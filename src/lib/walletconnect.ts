"use client";

import type SignClientType from "@walletconnect/sign-client";
import type { SessionTypes } from "@walletconnect/types";
import { BRAND } from "./brand";
import { networkPassphrase } from "./env";

/**
 * Phone support: phone browsers can't run the Varial extension, so on phones
 * we connect to the Varial mobile app over WalletConnect instead. The
 * extension path in wallet.ts is unchanged on laptops.
 */

const PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "";

// Varial's id in the WalletConnect wallet directory, shown first in the picker.
const VARIAL_WALLET_ID = "997a355c8f682468706a76cff1b004a7115f505fb962dac54b6e9b442dd1c380";

const PUBNET = "Public Global Stellar Network ; September 2015";
const chain = networkPassphrase === PUBNET ? "stellar:pubnet" : "stellar:testnet";

const METHODS = {
  sign: "stellar_signXDR",
  signMessage: "stellar_signMessage",
} as const;

const STORE_KEY = "findigo.wc.address";

type Modal = { open(o: { uri: string }): Promise<void> | void; close(): Promise<void> | void };

let clientPromise: Promise<SignClientType> | null = null;
let modalPromise: Promise<Modal> | null = null;

export function walletConnectEnabled(): boolean {
  return PROJECT_ID.length > 0;
}

/** A phone or tablet browser, or the Varial app's own browser. */
export function isMobileBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { stellar?: { platform?: string } };
  if (w.stellar?.platform === "mobile") return true;
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  // iPadOS reports itself as a Mac.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

function metadata() {
  const origin = typeof window !== "undefined" ? window.location.origin : BRAND.url;
  return {
    name: BRAND.name,
    description: BRAND.tagline,
    url: origin,
    icons: [`${origin}/apple-icon.png`],
  };
}

function getClient(): Promise<SignClientType> {
  if (!clientPromise) {
    clientPromise = import("@walletconnect/sign-client").then(({ SignClient }) =>
      SignClient.init({ projectId: PROJECT_ID, metadata: metadata() }),
    );
    clientPromise.catch(() => {
      clientPromise = null;
    });
  }
  return clientPromise;
}

function getModal(): Promise<Modal> {
  if (!modalPromise) {
    modalPromise = Promise.all([import("@reown/appkit/core"), import("@reown/appkit/networks")]).then(
      ([{ createAppKit }, { mainnet }]) =>
        createAppKit({
          projectId: PROJECT_ID,
          manualWCControl: true,
          // AppKit needs a network to start; Stellar itself goes through the sign client.
          networks: [mainnet],
          metadata: metadata(),
          featuredWalletIds: [VARIAL_WALLET_ID],
          includeWalletIds: [VARIAL_WALLET_ID],
          features: { analytics: false, email: false, socials: false },
        }) as unknown as Modal,
    );
    modalPromise.catch(() => {
      modalPromise = null;
    });
  }
  return modalPromise;
}

function remember(address: string | null) {
  try {
    if (address) localStorage.setItem(STORE_KEY, address);
    else localStorage.removeItem(STORE_KEY);
  } catch {
    // storage can be unavailable (private mode); the session still works this visit
  }
}

function accountsOf(session: SessionTypes.Struct): string[] {
  return (session.namespaces.stellar?.accounts ?? [])
    .filter((a) => a.startsWith(`${chain}:`))
    .map((a) => a.split(":")[2]);
}

async function sessionFor(address: string): Promise<SessionTypes.Struct | null> {
  const client = await getClient();
  const now = Math.floor(Date.now() / 1000);
  return (
    client.session
      .getAll()
      .filter((s) => s.expiry > now)
      .find((s) => accountsOf(s).includes(address)) ?? null
  );
}

/** After sending a request, bring the wallet app forward so the person sees it. */
function openWalletApp(session: SessionTypes.Struct) {
  if (!isMobileBrowser()) return;
  const w = window as unknown as { stellar?: { platform?: string } };
  if (w.stellar?.platform === "mobile") return; // already inside the Varial app
  const link = session.peer.metadata.redirect?.universal || session.peer.metadata.redirect?.native;
  if (link) window.location.href = link;
}

export async function wcConnect(): Promise<string> {
  const client = await getClient();
  const { uri, approval } = await client.connect({
    requiredNamespaces: {
      stellar: { methods: [METHODS.sign, METHODS.signMessage], chains: [chain], events: [] },
    },
  });
  const modal = await getModal();
  if (uri) await modal.open({ uri });
  try {
    const session = await approval();
    const address = accountsOf(session)[0];
    if (!address) throw new Error("Varial didn't share a Test Net account.");
    remember(address);
    return address;
  } finally {
    await modal.close();
  }
}

/** The account from an earlier phone connection, if its session is still alive. */
export async function wcRestore(): Promise<string | null> {
  if (!walletConnectEnabled()) return null;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
  if (!saved) return null;
  const session = await sessionFor(saved);
  if (!session) remember(null);
  return session ? saved : null;
}

async function request<T>(address: string, method: string, params: Record<string, string>): Promise<T> {
  const session = await sessionFor(address);
  if (!session) throw new Error("Your Varial connection expired. Sign in again.");
  const client = await getClient();
  const pending = client.request<T>({ topic: session.topic, chainId: chain, request: { method, params } });
  openWalletApp(session);
  return pending;
}

export async function wcSignMessage(message: string, address: string): Promise<string> {
  const res = await request<{ signature: string }>(address, METHODS.signMessage, { message });
  return res.signature;
}

export async function wcSignTx(xdr: string, address: string): Promise<string> {
  const res = await request<{ signedXDR: string }>(address, METHODS.sign, { xdr });
  return res.signedXDR;
}

export async function wcDisconnect(): Promise<void> {
  remember(null);
  if (!clientPromise) return;
  const client = await getClient();
  await Promise.all(
    client.session.getAll().map((s) =>
      client.disconnect({ topic: s.topic, reason: { code: 6000, message: "Signed out" } }).catch(() => {}),
    ),
  );
}
