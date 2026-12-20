import "server-only";
import { redirect } from "next/navigation";
import { adminWallets } from "./env";
import { getProfile } from "./profiles";
import { getSession } from "./session";

export async function currentWallet(): Promise<string | null> {
  return (await getSession())?.wallet ?? null;
}

/** Signed in with a profile; otherwise sends the person to sign in or finish their profile first. */
export async function requireWallet(next: string): Promise<string> {
  const w = await currentWallet();
  if (!w) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  if (!(await getProfile(w))) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  return w;
}

export function isAdmin(wallet: string | null): boolean {
  return Boolean(wallet && adminWallets().includes(wallet));
}
