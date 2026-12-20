import "server-only";
import { checkName, checkUsername } from "./profile-rules";
import { db } from "./supabase";

export { checkName, checkUsername, initials } from "./profile-rules";

export type Profile = { wallet: string; name: string; username: string; created_at: string };

export async function getProfile(wallet: string | null): Promise<Profile | null> {
  if (!wallet) return null;
  const { data } = await db().from("profiles").select("wallet, name, username, created_at").eq("wallet", wallet).maybeSingle();
  return (data as Profile | null) ?? null;
}

export async function profilesOf(wallets: string[]): Promise<Record<string, Profile>> {
  const ids = [...new Set(wallets)];
  if (!ids.length) return {};
  const { data } = await db().from("profiles").select("wallet, name, username, created_at").in("wallet", ids);
  return Object.fromEntries(((data ?? []) as Profile[]).map((p) => [p.wallet, p]));
}

export async function saveProfile(wallet: string, rawName: string, rawUsername: string): Promise<{ ok: true } | { ok: false; error: string; field: "name" | "username" }> {
  const n = checkName(rawName);
  if (!n.ok) return { ...n, field: "name" };
  const u = checkUsername(rawUsername);
  if (!u.ok) return { ...u, field: "username" };
  const { error } = await db()
    .from("profiles")
    .upsert({ wallet, name: n.name, username: u.username, updated_at: new Date().toISOString() }, { onConflict: "wallet" });
  if (error?.code === "23505") return { ok: false, error: "That username is taken.", field: "username" };
  if (error) return { ok: false, error: "Couldn’t save. Try again.", field: "name" };
  return { ok: true };
}
