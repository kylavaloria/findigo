"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentWallet, isAdmin } from "@/lib/auth";
import { getProvider, type Provider } from "@/lib/registry";
import { encrypt, maskSecret } from "@/lib/secrets";
import { serviceDefinitionSchema } from "@/lib/service-contract";
import { db } from "@/lib/supabase";

type Result = { ok: true; message?: string } | { ok: false; error: string };

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const providerSchema = z.object({
  name: z.string().trim().min(2, "Give your app a name.").max(80),
  description: z.string().trim().max(600).default(""),
  website: z.union([z.literal(""), z.url("Website must be a link.")]).default(""),
});

async function owned(providerId: string): Promise<{ wallet: string; provider: Provider } | null> {
  const wallet = await currentWallet();
  if (!wallet) redirect("/sign-in?next=/developers");
  const provider = await getProvider(providerId);
  if (!provider) return null;
  if (provider.owner_wallet !== wallet && !isAdmin(wallet)) return null;
  return { wallet, provider };
}

export async function registerProvider(input: unknown): Promise<Result | never> {
  const wallet = await currentWallet();
  if (!wallet) redirect("/sign-in?next=/developers");
  const p = providerSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Check the details." };
  const base = slugify(p.data.name) || "app";
  let slug = base.length < 2 ? `${base}-app` : base;
  const { data: taken } = await db().from("providers").select("id").eq("slug", slug).maybeSingle();
  if (taken) slug = `${base.slice(0, 33)}-${Math.random().toString(36).slice(2, 7)}`;
  const { data, error } = await db()
    .from("providers")
    .insert({ slug, name: p.data.name, description: p.data.description, website: p.data.website || null, owner_wallet: wallet, status: "pending" })
    .select("id")
    .single();
  if (error) return { ok: false, error: "Couldn’t register the app. Try a different name." };
  redirect(`/developers/providers/${data.id}`);
}

export async function updateProvider(providerId: string, input: unknown): Promise<Result> {
  const o = await owned(providerId);
  if (!o) return { ok: false, error: "Not found." };
  const p = providerSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Check the details." };
  await db()
    .from("providers")
    .update({ name: p.data.name, description: p.data.description, website: p.data.website || null, updated_at: new Date().toISOString() })
    .eq("id", providerId);
  revalidatePath(`/developers/providers/${providerId}`);
  return { ok: true, message: "Saved." };
}

export async function saveSecret(providerId: string, value: string): Promise<Result> {
  const o = await owned(providerId);
  if (!o) return { ok: false, error: "Not found." };
  const v = String(value ?? "").trim();
  if (v.length < 6 || v.length > 500) return { ok: false, error: "That key looks too short." };
  await db()
    .from("provider_secrets")
    .upsert({ provider_id: providerId, name: "apiKey", value_enc: encrypt(v), hint: maskSecret(v), updated_at: new Date().toISOString() });
  revalidatePath(`/developers/providers/${providerId}`);
  return { ok: true, message: "Key saved. It’s stored encrypted and never shown again." };
}

export async function saveService(providerId: string, serviceId: string | null, slugInput: string, json: string): Promise<Result> {
  const o = await owned(providerId);
  if (!o) return { ok: false, error: "Not found." };
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    return { ok: false, error: `That isn’t valid JSON: ${e instanceof Error ? e.message : ""}` };
  }
  const def = serviceDefinitionSchema.safeParse(raw);
  if (!def.success) {
    const i = def.error.issues[0];
    return { ok: false, error: `${i?.path.join(".") || "definition"}: ${i?.message ?? "invalid"}` };
  }
  const keys = def.data.actions.map((a) => a.key);
  if (new Set(keys).size !== keys.length) return { ok: false, error: "Each action needs its own key." };
  if (serviceId) {
    const { error } = await db()
      .from("services")
      .update({ definition: def.data, updated_at: new Date().toISOString() })
      .eq("id", serviceId)
      .eq("provider_id", providerId);
    if (error) return { ok: false, error: "Couldn’t save the service." };
  } else {
    const slug = slugify(slugInput || def.data.name);
    if (slug.length < 2) return { ok: false, error: "Give the service a longer name." };
    const { error } = await db().from("services").insert({ provider_id: providerId, slug, definition: def.data });
    if (error) return { ok: false, error: error.code === "23505" ? "You already have a service with that name." : "Couldn’t add the service." };
  }
  revalidatePath(`/developers/providers/${providerId}`);
  return { ok: true, message: "Saved and checked against the service contract." };
}

export async function toggleService(providerId: string, serviceId: string, enabled: boolean): Promise<Result> {
  const o = await owned(providerId);
  if (!o) return { ok: false, error: "Not found." };
  await db().from("services").update({ enabled, updated_at: new Date().toISOString() }).eq("id", serviceId).eq("provider_id", providerId);
  revalidatePath(`/developers/providers/${providerId}`);
  return { ok: true };
}

export async function deleteService(providerId: string, serviceId: string): Promise<Result> {
  const o = await owned(providerId);
  if (!o) return { ok: false, error: "Not found." };
  await db().from("services").delete().eq("id", serviceId).eq("provider_id", providerId);
  revalidatePath(`/developers/providers/${providerId}`);
  return { ok: true };
}

/** Admins: approve, reject or suspend a provider, with an optional note the provider sees. */
export async function reviewProvider(providerId: string, status: "approved" | "rejected" | "suspended" | "pending", note: string): Promise<Result> {
  const wallet = await currentWallet();
  if (!isAdmin(wallet)) return { ok: false, error: "Admins only." };
  if (!["approved", "rejected", "suspended", "pending"].includes(status)) return { ok: false, error: "Unknown status." };
  await db()
    .from("providers")
    .update({ status, review_note: String(note ?? "").slice(0, 400) || null, updated_at: new Date().toISOString() })
    .eq("id", providerId);
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true };
}
