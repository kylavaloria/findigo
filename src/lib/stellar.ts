import "server-only";
import {
  Account,
  Address,
  Asset,
  Contract,
  Horizon,
  Keypair,
  Memo,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { networkPassphrase, publicEnv } from "./env";

const horizon = () => new Horizon.Server(publicEnv.horizonUrl);
const soroban = () => new rpc.Server(publicEnv.rpcUrl);

export const explorerTx = (hash: string) =>
  `https://stellar.expert/explorer/${publicEnv.network === "mainnet" ? "public" : "testnet"}/tx/${hash}`;

// ---------- payments (classic XLM) ----------

export async function buildPayment(a: { from: string; to: string; amount: number; memo?: string }): Promise<string> {
  const account = await horizon().loadAccount(a.from);
  const b = new TransactionBuilder(account, { fee: "1000", networkPassphrase }).addOperation(
    Operation.payment({ destination: a.to, asset: Asset.native(), amount: a.amount.toFixed(7) }),
  );
  if (a.memo) b.addMemo(Memo.text(a.memo.slice(0, 28)));
  return b.setTimeout(600).build().toXDR();
}

export async function submitSigned(signedXdr: string): Promise<{ hash: string; ledger: number }> {
  const tx = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  try {
    const res = await horizon().submitTransaction(tx);
    return { hash: res.hash, ledger: res.ledger };
  } catch (e) {
    const codes = (e as { response?: { data?: { extras?: { result_codes?: unknown } } } }).response?.data?.extras?.result_codes;
    throw new Error(codes ? `Stellar rejected the transaction: ${JSON.stringify(codes)}` : "Stellar rejected the transaction.");
  }
}

export async function paymentStatus(hash: string): Promise<"succeeded" | "failed" | "pending"> {
  try {
    const tx = await horizon().transactions().transaction(hash).call();
    return tx.successful ? "succeeded" : "failed";
  } catch {
    return "pending";
  }
}

/**
 * Free test XLM. Friendbot only funds accounts that don't exist yet, and Google/email
 * (Cavos) wallets are created empty, so for an existing account we fund a throwaway
 * account with Friendbot and send from it.
 */
export async function friendbot(address: string): Promise<void> {
  if (publicEnv.network === "mainnet") throw new Error("Test XLM is only for the test network.");
  const exists = await horizon()
    .loadAccount(address)
    .then(() => true)
    .catch(() => false);
  if (!exists) {
    const res = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`);
    if (!res.ok && res.status !== 400) throw new Error("Couldn’t get free test XLM right now.");
    return;
  }
  const temp = Keypair.random();
  const res = await fetch(`https://friendbot.stellar.org/?addr=${temp.publicKey()}`);
  if (!res.ok) throw new Error("Couldn’t get free test XLM right now.");
  const from = await horizon().loadAccount(temp.publicKey());
  const tx = new TransactionBuilder(from, { fee: "1000", networkPassphrase })
    .addOperation(Operation.payment({ destination: address, asset: Asset.native(), amount: "1000" }))
    .setTimeout(60)
    .build();
  tx.sign(temp);
  await horizon().submitTransaction(tx);
}

/** Keys allowed to sign for an account (empty if it doesn't exist yet). */
export async function accountSigners(address: string): Promise<string[]> {
  try {
    const a = await horizon().loadAccount(address);
    return a.signers.filter((s) => s.weight > 0 && s.type === "ed25519_public_key").map((s) => s.key);
  } catch {
    return [];
  }
}

// ---------- read-only Soroban calls ----------

export type ReadArg = { type: "bytes32" | "address" | "symbol" | "u32" | "string"; value: string };

export function toScVal(a: ReadArg): xdr.ScVal {
  switch (a.type) {
    case "bytes32": {
      const hex = a.value.trim().toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error("Expected a 64-character hex id.");
      return xdr.ScVal.scvBytes(Buffer.from(hex, "hex"));
    }
    case "address":
      return new Address(a.value).toScVal();
    case "symbol":
      return xdr.ScVal.scvSymbol(a.value);
    case "u32":
      return xdr.ScVal.scvU32(Number(a.value));
    default:
      return nativeToScVal(a.value, { type: "string" });
  }
}

/** Simulate a read-only contract call and return its result as plain JS. */
export async function sorobanRead(contractId: string, fn: string, args: xdr.ScVal[]): Promise<unknown> {
  const source = new Account(Keypair.random().publicKey(), "0");
  const tx = new TransactionBuilder(source, { fee: "100", networkPassphrase })
    .addOperation(new Contract(contractId).call(fn, ...args))
    .setTimeout(30)
    .build();
  const sim = await soroban().simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error.includes("Error(Contract") ? "Not found on Stellar." : "The contract call failed.");
  if (!sim.result) throw new Error("The contract returned nothing.");
  return jsonSafe(scValToNative(sim.result.retval));
}

/** Contract values can hold bigints and bytes; make them JSON-friendly. */
export function jsonSafe(v: unknown): unknown {
  if (typeof v === "bigint") return v.toString();
  if (v instanceof Uint8Array) return Buffer.from(v).toString("hex");
  if (Array.isArray(v)) return v.map(jsonSafe);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, jsonSafe(x)]));
  return v;
}

// ---------- Reflector price oracles (SEP-40) ----------

/** Reflector's public testnet oracles (see the Stellar docs' oracle providers page). */
const REFLECTOR = {
  testnet: { crypto: "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63", fiat: "CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W" },
  mainnet: { crypto: "CAFJZQWSED6YAWZU3GWRTOCNPPCGBN32L7QV43XX5LZLFTK6JLN34DLN", fiat: "CBKGPWGKSKZF52CFHMTRR23TBWTPMRDIYZ4O2P5VS65BMHYH4DXMCJZC" },
};

const other = (symbol: string) => xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Other"), xdr.ScVal.scvSymbol(symbol)]);

async function lastPriceUsd(contractId: string, symbol: string): Promise<{ price: number; at: number } | null> {
  const [decimals, last] = await Promise.all([
    sorobanRead(contractId, "decimals", []),
    sorobanRead(contractId, "lastprice", [other(symbol)]),
  ]);
  if (!last || typeof last !== "object") return null;
  const { price, timestamp } = last as { price: string; timestamp: string };
  return { price: Number(price) / 10 ** Number(decimals), at: Number(timestamp) * 1000 };
}

export type XlmPrice = { usd: number; php: number | null; at: number; source: string };

let cached: { value: XlmPrice; until: number } | null = null;

/** XLM in USD (and PHP), from Reflector. Cached for a minute. */
export async function xlmPrice(): Promise<XlmPrice | null> {
  if (cached && cached.until > Date.now()) return cached.value;
  const o = REFLECTOR[publicEnv.network];
  try {
    const [xlm, php] = await Promise.all([lastPriceUsd(o.crypto, "XLM"), lastPriceUsd(o.fiat, "PHP").catch(() => null)]);
    if (!xlm) return null;
    // The fiat oracle quotes PHP in USD, so XLM in PHP = XLM/USD ÷ PHP/USD.
    const value = { usd: xlm.price, php: php && php.price > 0 ? xlm.price / php.price : null, at: xlm.at, source: "Reflector" };
    cached = { value, until: Date.now() + 60_000 };
    return value;
  } catch (e) {
    console.warn("reflector price failed", e);
    return null;
  }
}
