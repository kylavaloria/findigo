import "server-only";
import { redirect } from "next/navigation";
import { adminWallets } from "./env";
import { getSession } from "./session";

export async function currentWallet(): Promise<string | null> {
  return (await getSession())?.wallet ?? null;
}

export async function requireWallet(next: string): Promise<string> {
  const w = await currentWallet();
  if (!w) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return w;
}

export function isAdmin(wallet: string | null): boolean {
  return Boolean(wallet && adminWallets().includes(wallet));
}
