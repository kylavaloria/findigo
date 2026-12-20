"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentWallet } from "@/lib/auth";
import { safeNext } from "@/lib/format";
import { checkUsername, saveProfile } from "@/lib/profiles";
import { db } from "@/lib/supabase";

type R = { ok: true; message?: string } | { ok: false; error: string; field?: "name" | "username" };

async function signedIn(): Promise<string> {
  const w = await currentWallet();
  if (!w) redirect("/sign-in?next=/me");
  return w;
}

/** First-time setup: save, then continue to where they were going. */
export async function createProfile(name: string, username: string, next: string): Promise<R> {
  const w = await signedIn();
  const r = await saveProfile(w, String(name ?? ""), String(username ?? ""));
  if (!r.ok) return r;
  revalidatePath("/", "layout");
  redirect(safeNext(next) ?? "/");
}

export async function updateProfile(name: string, username: string): Promise<R> {
  const w = await signedIn();
  const r = await saveProfile(w, String(name ?? ""), String(username ?? ""));
  if (!r.ok) return r;
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

/** Live check while typing. */
export async function usernameAvailable(raw: string): Promise<{ ok: boolean; message: string }> {
  const w = await signedIn();
  const u = checkUsername(String(raw ?? ""));
  if (!u.ok) return { ok: false, message: u.error };
  const { data } = await db().from("profiles").select("wallet").eq("username", u.username).maybeSingle();
  if (data && data.wallet !== w) return { ok: false, message: "That username is taken." };
  return { ok: true, message: `@${u.username} is available.` };
}
