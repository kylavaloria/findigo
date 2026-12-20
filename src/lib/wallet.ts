"use client";

import {
  getNetworkDetails,
  isConnected,
  requestAccess,
  signMessage,
  signTransaction,
} from "@stellar/varial-sdk";
import { cavosEnabled, getCavos, waitForCavos } from "./cavos-store";
import { networkPassphrase } from "./env";
import {
  isMobileBrowser,
  walletConnectEnabled,
  wcConnect,
  wcDisconnect,
  wcRestore,
  wcSignMessage,
  wcSignTx,
} from "./walletconnect";

/**
 * Thin wrapper around the Varial wallet (formerly Freighter) so the rest of
 * the app doesn't depend on it directly. Passkey wallets can plug in behind
 * the same functions later.
 */

export const WALLET_NAME = "Varial";
export const WALLET_URL = "https://varialwallet.com";

export type WalletError = { kind: "declined" | "not-installed" | "other"; message: string };

function toError(e: unknown): WalletError {
  const msg =
    typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  if (/declin|reject|denied|cancel/i.test(msg)) {
    return { kind: "declined", message: `The request was declined in ${WALLET_NAME}.` };
  }
  return { kind: "other", message: msg || `Something went wrong with ${WALLET_NAME}.` };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * End-to-end tests can't click through the Varial extension, so they install a
 * stand-in wallet on `window` that signs with a test key. It is only looked at
 * when the app was built with NEXT_PUBLIC_E2E=1; production builds never read it.
 */
type TestWallet = {
  address(): Promise<string>;
  signMessage(message: string): Promise<string>;
  signTransaction(xdr: string): Promise<string>;
};
function testWallet(): TestWallet | null {
  if (process.env.NEXT_PUBLIC_E2E !== "1" || typeof window === "undefined") return null;
  return (window as unknown as { __testWallet?: TestWallet }).__testWallet ?? null;
}

/**
 * Is the wallet extension on this page? The SDK gives the extension only 2s
 * to answer, and an idle extension can take longer to wake up, so try a few
 * times before deciding it isn't installed.
 */
/** On phones the extension can't run, so we talk to the Varial app instead. */
export function usesMobileWallet(): boolean {
  return !testWallet() && isMobileBrowser() && walletConnectEnabled();
}

export async function hasWallet(attempts = 3): Promise<boolean> {
  if (testWallet()) return true;
  if (usesMobileWallet()) return true;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await isConnected();
      if (res?.isConnected) return true;
    } catch {
      // ignore and retry
    }
    if (i < attempts - 1) await wait(300);
  }
  return false;
}

export async function connectWallet(): Promise<{ address: string } | { error: WalletError }> {
  const tw = testWallet();
  if (tw) return { address: await tw.address() };
  if (usesMobileWallet()) {
    try {
      return { address: await wcConnect() };
    } catch (e) {
      return { error: toError(e) };
    }
  }
  if (!(await hasWallet())) {
    return { error: { kind: "not-installed", message: `${WALLET_NAME} isn't installed.` } };
  }
  const res = await requestAccess();
  if (res.error || !res.address) return { error: toError(res.error ?? "No address returned.") };
  return { address: res.address };
}

/** Is the wallet set to the network this app uses? */
export async function isOnAppNetwork(): Promise<boolean> {
  if (testWallet()) return true;
  if (usesMobileWallet()) return true; // the connection itself is limited to this app's network
  try {
    const details = await getNetworkDetails();
    return details?.networkPassphrase === networkPassphrase;
  } catch {
    return false;
  }
}

function toBase64(sig: unknown): string | null {
  if (typeof sig === "string") return sig;
  if (sig instanceof Uint8Array) return btoa(String.fromCharCode(...sig));
  if (sig && typeof sig === "object") {
    const data = "data" in sig ? (sig as { data: unknown }).data : Object.values(sig);
    if (Array.isArray(data)) return btoa(String.fromCharCode(...(data as number[])));
  }
  return null;
}

/** Sign a plain-text message (SEP-53). Returns the signature as base64. */
export async function signText(
  message: string,
  address: string,
): Promise<{ signature: string } | { error: WalletError }> {
  try {
    const tw = testWallet();
    if (tw) return { signature: await tw.signMessage(message) };
    if (usesMobileWallet()) {
      const signature = toBase64(await wcSignMessage(message, address));
      if (!signature) return { error: { kind: "other", message: `${WALLET_NAME} didn't return a signature.` } };
      return { signature };
    }
    const res = await signMessage(message, { address, networkPassphrase });
    if (res.error) return { error: toError(res.error) };
    if (res.signerAddress && res.signerAddress !== address) {
      return {
        error: {
          kind: "other",
          message: `${WALLET_NAME} signed with a different account. Switch back and try again.`,
        },
      };
    }
    const signature = toBase64(res.signedMessage);
    if (!signature) return { error: { kind: "other", message: `${WALLET_NAME} didn't return a signature.` } };
    return { signature };
  } catch (e) {
    return { error: toError(e) };
  }
}

/** Ask the wallet to approve (sign) a transaction. Returns the signed XDR. */
export async function signTx(
  txXdr: string,
  address: string,
): Promise<{ signedXdr: string } | { error: WalletError }> {
  try {
    // Signed in with Google or email: the Cavos wallet signs, no wallet app involved.
    const cavos = getCavos() ?? (cavosEnabled() ? await waitForCavos(6000) : null);
    if (cavos?.wallet && cavos.wallet.address === address) return await signWithCavos(txXdr);
    const tw = testWallet();
    if (tw) return { signedXdr: await tw.signTransaction(txXdr) };
    if (usesMobileWallet()) return { signedXdr: await wcSignTx(txXdr, address) };
    if (!(await hasWallet())) return { error: { kind: "not-installed", message: `${WALLET_NAME} isn't installed.` } };
    if (!(await isOnAppNetwork())) {
      return {
        error: { kind: "other", message: `${WALLET_NAME} is on a different network. Switch it to Test Net in Settings → Network.` },
      };
    }
    const res = await signTransaction(txXdr, { address, networkPassphrase });
    if (res.error) return { error: toError(res.error) };
    if (res.signerAddress && res.signerAddress !== address) {
      return {
        error: {
          kind: "other",
          message: `${WALLET_NAME} is using a different account than the one you signed in with. Switch accounts and try again.`,
        },
      };
    }
    return { signedXdr: res.signedTxXdr };
  } catch (e) {
    return { error: toError(e) };
  }
}

async function signWithCavos(txXdr: string): Promise<{ signedXdr: string } | { error: WalletError }> {
  const c = getCavos()!;
  const w = c.wallet!;
  if (w.status === "needs-device-approval") {
    await c.authorizeDevice();
    if (w.status === "needs-device-approval") return { error: { kind: "other", message: "Approve this device first, then try again." } };
  }
  if (w.status === "undeployed") await w.create();
  return { signedXdr: await w.signXdr(txXdr) };
}

/** Is this address the Google/email (Cavos) wallet open in this browser? */
export function isCavosAddress(address: string): boolean {
  return getCavos()?.wallet?.address === address;
}

/** Phone only: the account from an earlier Varial app connection, if still alive. */
export async function restoreMobileWallet(): Promise<string | null> {
  return usesMobileWallet() ? wcRestore() : null;
}

/** Drop the phone connection when someone signs out. No-op on laptops. */
export async function disconnectWallet(): Promise<void> {
  try {
    getCavos()?.logout();
  } catch {}
  if (usesMobileWallet()) await wcDisconnect().catch(() => {});
}
