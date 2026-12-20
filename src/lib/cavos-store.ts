"use client";

import type { CavosStellar } from "@cavos/kit";
import { useSyncExternalStore } from "react";

/**
 * The Cavos provider is loaded on its own (it's a large bundle), so the rest
 * of the app reads it through this small store instead of React context.
 */

export type CavosApi = {
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  userName: string | null;
  wallet: CavosStellar | null;
  status: "undeployed" | "ready" | "needs-device-approval" | null;
  openModal: () => void;
  authorizeDevice: () => Promise<void>;
  logout: () => void;
};

export const CAVOS_APP_ID = process.env.NEXT_PUBLIC_CAVOS_APP_ID ?? "";
export const CAVOS_APP_SALT = process.env.NEXT_PUBLIC_CAVOS_APP_SALT || "findigo";
export const cavosEnabled = (): boolean => Boolean(CAVOS_APP_ID);

let current: CavosApi | null = null;
const listeners = new Set<() => void>();

export function setCavos(api: CavosApi | null): void {
  current = api;
  listeners.forEach((l) => l());
}

export function getCavos(): CavosApi | null {
  return current;
}

export function useCavosApi(): CavosApi | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}

/** Wait until the provider has loaded and settled (or give up). */
export async function waitForCavos(ms = 8000): Promise<CavosApi | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (current && !current.isLoading) return current;
    await new Promise((r) => setTimeout(r, 150));
  }
  return current;
}

/** The person chose "Continue with Google or email"; survives the OAuth redirect. */
const PENDING = "fg_cavos_pending";
export function markCavosPending(next: string | null): void {
  try {
    sessionStorage.setItem(PENDING, JSON.stringify({ next, at: Date.now() }));
  } catch {}
}
export function takeCavosPending(): { next: string | null } | null {
  try {
    const raw = sessionStorage.getItem(PENDING);
    if (!raw) return null;
    const v = JSON.parse(raw) as { next: string | null; at: number };
    if (Date.now() - v.at > 15 * 60 * 1000) {
      sessionStorage.removeItem(PENDING);
      return null;
    }
    return { next: v.next };
  } catch {
    return null;
  }
}
export function clearCavosPending(): void {
  try {
    sessionStorage.removeItem(PENDING);
  } catch {}
}
