import "server-only";
import { Asset, Horizon, Operation, TransactionBuilder, rpc, scValToNative, type Transaction } from "@stellar/stellar-sdk";
import { getListing } from "./catalog";
import { adminWallets, networkPassphrase, publicEnv } from "./env";
import { USDC, escrowEnabled } from "./escrow-math";
import { O_COLS, n, notifyApp, type Order } from "./orders";
import { db, dbError } from "./supabase";

/**
 * Escrow payments for services, on Trustless Work (single-release escrow, testnet USDC).
 *
 * Roles: the buyer approves and releases; the app's payout wallet is the service
 * provider and receiver; Findigo is the platform and resolves disputes. Every step is
 * a transaction Trustless Work builds and the signer approves in their own wallet;
 * Findigo checks the signed transaction is the one it was given before sending it.
 */

export type EscrowStep = "deploy" | "fund" | "approve" | "release" | "dispute" | "resolve";
type Fail = { ok: false; error: string };

const BASE = publicEnv.network === "mainnet" ? "https://api.trustlesswork.com" : "https://dev.api.trustlesswork.com";
const horizon = () => new Horizon.Server(publicEnv.horizonUrl);

export function platformWallet(): string | null {
  return process.env.PLATFORM_WALLET || adminWallets()[0] || null;
}

async function tw<T>(path: string, body: unknown): Promise<T> {
  const key = process.env.TRUSTLESS_WORK_API_KEY;
  if (!key) throw new Error("Escrow isn’t set up yet.");
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {}
  if (!res.ok) {
    const msg = (data as { message?: unknown } | null)?.message;
    console.error("trustless work", path, res.status, text.slice(0, 500));
    throw new EscrowApiError(Array.isArray(msg) ? msg.join(", ") : typeof msg === "string" ? msg : `Trustless Work answered ${res.status}.`);
  }
  return data as T;
}

class EscrowApiError extends Error {}

// ---------- the buyer's USDC ----------

export type UsdcStatus = { exists: boolean; xlm: number; trustline: boolean; usdc: number };

export async function usdcStatus(address: string): Promise<UsdcStatus> {
  try {
    const a = await horizon().loadAccount(address);
    const xlm = Number(a.balances.find((b) => b.asset_type === "native")?.balance ?? 0);
    const line = a.balances.find(
      (b) => (b.asset_type === "credit_alphanum4" || b.asset_type === "credit_alphanum12") && b.asset_code === USDC.code && b.asset_issuer === USDC.issuer,
    );
    return { exists: true, xlm, trustline: Boolean(line), usdc: line ? Number(line.balance) : 0 };
  } catch {
    return { exists: false, xlm: 0, trustline: false, usdc: 0 };
  }
}

/** A changeTrust for USDC, for wallets that sign their own (Varial). */
export async function buildUsdcTrustline(address: string): Promise<string> {
  const account = await horizon().loadAccount(address);
  return new TransactionBuilder(account, { fee: "1000", networkPassphrase })
    .addOperation(Operation.changeTrust({ asset: new Asset(USDC.code, USDC.issuer) }))
    .setTimeout(300)
    .build()
    .toXDR();
}

export async function submitTrustline(address: string, signedXdr: string): Promise<{ ok: true } | Fail> {
  try {
    const tx = TransactionBuilder.fromXDR(signedXdr, networkPassphrase) as Transaction;
    const op = tx.operations[0];
    if (tx.source !== address || tx.operations.length !== 1 || op.type !== "changeTrust") return { ok: false, error: "That isn’t the USDC setup transaction." };
    await horizon().submitTransaction(tx);
    return { ok: true };
  } catch (e) {
    console.error("trustline submit failed", e);
    return { ok: false, error: /low_reserve|underfunded/i.test(String((e as Error)?.message ?? e)) ? "You need a little XLM first (0.5 XLM). Add free test XLM." : "Stellar didn’t accept it. Try again." };
  }
}

// ---------- escrow steps ----------

function who(order: Order, step: EscrowStep): string {
  return step === "resolve" ? platformWallet()! : order.buyer_wallet;
}

/** Ask Trustless Work for the next transaction and remember it until it comes back signed. */
export async function prepareEscrowStep(
  order: Order,
  step: EscrowStep,
  wallet: string,
  opts: { refundBuyer?: boolean } = {},
): Promise<{ ok: true; xdr: string } | Fail> {
  if (!escrowEnabled()) return { ok: false, error: "Escrow isn’t set up yet." };
  if (order.method !== "escrow") return { ok: false, error: "This order isn’t an escrow payment." };
  if (wallet !== who(order, step)) return { ok: false, error: "You can’t do that for this order." };
  const allowed: Record<EscrowStep, boolean> = {
    deploy: !order.escrow_id,
    fund: Boolean(order.escrow_id) && order.escrow_status === "created",
    approve: order.escrow_status === "funded",
    release: order.escrow_status === "funded",
    dispute: order.escrow_status === "funded",
    resolve: order.escrow_status === "disputed",
  };
  if (!allowed[step]) return { ok: false, error: "This step isn’t available for this order right now." };

  const amount = order.amount_usdc ?? 0;
  try {
    let res: { unsignedTransaction?: string; status?: string; message?: string };
    if (step === "deploy") {
      const platform = platformWallet();
      if (!platform) return { ok: false, error: "Escrow isn’t set up yet." };
      const listing = await getListing(order.listing_id);
      res = await tw("/deployer/single-release", {
        signer: order.buyer_wallet,
        engagementId: `findigo-${order.id}`,
        title: (listing?.title ?? "Findigo order").slice(0, 80),
        description: `Findigo order ${order.id.slice(0, 8)}: held until the buyer confirms delivery.`,
        roles: {
          approver: order.buyer_wallet,
          serviceProvider: order.payout_wallet,
          platformAddress: platform,
          releaseSigner: order.buyer_wallet,
          disputeResolver: platform,
          receiver: order.payout_wallet,
        },
        amount,
        platformFee: 0,
        milestones: [{ description: (listing?.title ?? "Order delivered").slice(0, 120) }],
        trustline: { address: USDC.issuer, symbol: USDC.code },
      });
    } else if (step === "fund") {
      res = await tw("/escrow/single-release/fund-escrow", { contractId: order.escrow_id, signer: order.buyer_wallet, amount });
    } else if (step === "approve") {
      res = await tw("/escrow/single-release/approve-milestone", { contractId: order.escrow_id, milestoneIndex: "0", approver: order.buyer_wallet });
    } else if (step === "release") {
      res = await tw("/escrow/single-release/release-funds", { contractId: order.escrow_id, releaseSigner: order.buyer_wallet });
    } else if (step === "dispute") {
      res = await tw("/escrow/single-release/dispute-escrow", { contractId: order.escrow_id, signer: order.buyer_wallet });
    } else {
      const to = opts.refundBuyer ? order.buyer_wallet : order.payout_wallet;
      res = await tw("/escrow/single-release/resolve-dispute", {
        contractId: order.escrow_id,
        disputeResolver: wallet,
        distributions: [{ address: to, amount }],
      });
    }
    const xdrStr = res.unsignedTransaction;
    if (!xdrStr) return { ok: false, error: res.message ?? "Trustless Work didn’t return a transaction." };
    const { error } = await db().from("orders").update({ pay_xdr: xdrStr, escrow_step: step }).eq("id", order.id);
    if (error) throw dbError(error);
    return { ok: true, xdr: xdrStr };
  } catch (e) {
    if (e instanceof EscrowApiError) return { ok: false, error: friendlyTw(e.message) };
    console.error("prepareEscrowStep", step, e);
    return { ok: false, error: "Couldn’t reach the escrow service. Try again." };
  }
}

function friendlyTw(msg: string): string {
  if (/trustline/i.test(msg)) return "Your wallet needs USDC set up first.";
  if (/balance|insufficient|underfunded/i.test(msg)) return "Not enough USDC in your wallet.";
  return msg.length > 160 ? "The escrow service couldn’t prepare this step. Try again." : msg;
}

/**
 * The signed transaction must be the one Trustless Work built: same source, sequence
 * and contract calls. (Signing a contract call can add signatures inside it, so the
 * hash isn't enough to compare.)
 */
export function sameTransaction(unsignedXdr: string, signedXdr: string): boolean {
  try {
    const a = TransactionBuilder.fromXDR(unsignedXdr, networkPassphrase) as Transaction;
    const b = TransactionBuilder.fromXDR(signedXdr, networkPassphrase) as Transaction;
    if (a.source !== b.source || a.sequence !== b.sequence || a.operations.length !== b.operations.length) return false;
    return a.operations.every((op, i) => {
      const other = b.operations[i];
      if (op.type !== other.type) return false;
      if (op.type === "invokeHostFunction" && other.type === "invokeHostFunction") return op.func.toXDR("base64") === other.func.toXDR("base64");
      return Buffer.from(a.hash()).equals(Buffer.from(b.hash()));
    });
  } catch {
    return false;
  }
}

/** The contract id a deploy created, read from the transaction's result. */
async function deployedContract(hash: string): Promise<string | null> {
  const server = new rpc.Server(publicEnv.rpcUrl);
  for (let i = 0; i < 10; i++) {
    const r = await server.getTransaction(hash).catch(() => null);
    if (r?.status === "SUCCESS" && r.returnValue) {
      const v = scValToNative(r.returnValue) as unknown;
      const flat = Array.isArray(v) ? v : [v];
      const id = flat.find((x) => typeof x === "string" && /^C[A-Z0-9]{55}$/.test(x));
      return (id as string) ?? null;
    }
    if (r?.status === "FAILED") return null;
    await new Promise((res) => setTimeout(res, 1500));
  }
  return null;
}

export async function submitEscrowStep(order: Order, step: EscrowStep, wallet: string, signedXdr: string): Promise<{ ok: true; order: Order } | Fail> {
  if (order.escrow_step !== step || !order.pay_xdr) return { ok: false, error: "This step expired. Try again." };
  if (wallet !== who(order, step)) return { ok: false, error: "You can’t do that for this order." };
  if (!sameTransaction(order.pay_xdr, signedXdr)) return { ok: false, error: "That isn’t the transaction for this step. Try again." };
  const hash = Buffer.from((TransactionBuilder.fromXDR(signedXdr, networkPassphrase) as Transaction).hash()).toString("hex");

  let res: { status?: string; message?: string; contractId?: string; escrow?: { contractId?: string } };
  try {
    res = await tw("/helper/send-transaction", { signedXdr });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return { ok: false, error: /expired|too_late|bad_seq/i.test(msg) ? "That took too long. Try again." : friendlyTw(msg || "Stellar didn’t accept it.") };
  }
  if (res.status && res.status !== "SUCCESS") return { ok: false, error: res.message ? friendlyTw(res.message) : "Stellar didn’t accept it." };

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {
    pay_xdr: null,
    escrow_step: null,
    escrow_txs: [...order.escrow_txs, { step, hash, at: now }],
  };
  if (step === "deploy") {
    const id = res.contractId ?? res.escrow?.contractId ?? (await deployedContract(hash));
    if (!id) return { ok: false, error: "The escrow was sent, but we couldn’t read its address yet. Refresh in a moment." };
    Object.assign(patch, { escrow_id: id, escrow_status: "created" });
  } else if (step === "fund") {
    Object.assign(patch, { escrow_status: "funded", status: "paid", tx_hash: hash, paid_at: now });
  } else if (step === "release") {
    Object.assign(patch, { escrow_status: "released", status: order.status === "paid" ? "delivered" : order.status, delivered_at: order.delivered_at ?? now });
  } else if (step === "dispute") {
    Object.assign(patch, { escrow_status: "disputed" });
  } else if (step === "resolve") {
    Object.assign(patch, { escrow_status: "resolved" });
  }
  const { data, error } = await db().from("orders").update(patch).eq("id", order.id).select(O_COLS).single();
  if (error) throw dbError(error);
  const updated = n(data as Order);
  if (step === "fund") await notifyApp(updated);
  return { ok: true, order: updated };
}
