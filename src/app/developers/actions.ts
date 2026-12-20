"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentWallet, isAdmin, requireWallet } from "@/lib/auth";
import { getApp, type App } from "@/lib/catalog";
import { CATEGORY_SLUGS } from "@/lib/categories";
import { markDelivered } from "@/lib/orders";
import { encrypt, maskSecret } from "@/lib/secrets";
import { db } from "@/lib/supabase";

type R = { ok: true; message?: string } | { ok: false; error: string };

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const issue = (e: z.ZodError) => e.issues[0]?.message ?? "Check the details.";

async function signedIn(next = "/developers"): Promise<string> {
  return requireWallet(next);
}

async function ownApp(appId: string): Promise<{ wallet: string; app: App } | null> {
  const wallet = await signedIn();
  const app = await getApp(appId);
  if (!app || (app.owner_wallet !== wallet && !isAdmin(wallet))) return null;
  return { wallet, app };
}

const appSchema = z.object({
  name: z.string().trim().min(2, "Give your app a name.").max(80),
  tagline: z.string().trim().max(120, "Keep the tagline under 120 characters.").default(""),
  description: z.string().trim().max(600, "Keep the description under 600 characters.").default(""),
  category: z.enum(CATEGORY_SLUGS, "Pick a category."),
  website: z.union([z.literal(""), z.url("Website must be a link.")]).default(""),
  payout_wallet: z.union([z.literal(""), z.string().regex(/^G[A-Z2-7]{55}$/, "Payout wallet must be a Stellar address (G…).")]).default(""),
});

export async function registerApp(input: unknown): Promise<R> {
  const wallet = await signedIn();
  const p = appSchema.safeParse(input);
  if (!p.success) return { ok: false, error: issue(p.error) };
  let slug = slugify(p.data.name);
  if (slug.length < 2) slug = `${slug}-app`;
  const { data: taken } = await db().from("providers").select("id").eq("slug", slug).maybeSingle();
  if (taken) slug = `${slug.slice(0, 33)}-${randomBytes(3).toString("hex")}`;
  const { data, error } = await db()
    .from("providers")
    .insert({
      slug,
      name: p.data.name,
      tagline: p.data.tagline,
      description: p.data.description,
      category: p.data.category,
      website: p.data.website || null,
      payout_wallet: p.data.payout_wallet || wallet,
      owner_wallet: wallet,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: "Couldn’t register the app. Try another name." };
  redirect(`/developers/apps/${data.id}?tab=listings&new=1`);
}

export async function updateApp(appId: string, input: unknown): Promise<R> {
  const o = await ownApp(appId);
  if (!o) return { ok: false, error: "Not found." };
  const p = appSchema.safeParse(input);
  if (!p.success) return { ok: false, error: issue(p.error) };
  await db()
    .from("providers")
    .update({
      name: p.data.name,
      tagline: p.data.tagline,
      description: p.data.description,
      category: p.data.category,
      website: p.data.website || null,
      payout_wallet: p.data.payout_wallet || o.app.payout_wallet,
      updated_at: new Date().toISOString(),
    })
    .eq("id", appId);
  revalidatePath(`/developers/apps/${appId}`);
  return { ok: true, message: "Saved." };
}

const IMG = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

/** Upload one image (logo or listing photo) to the public media bucket. */
export async function uploadImage(appId: string, form: FormData): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const o = await ownApp(appId);
  if (!o) return { ok: false, error: "Not found." };
  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose an image." };
  const ext = IMG[file.type as keyof typeof IMG];
  if (!ext) return { ok: false, error: "Use a PNG, JPG or WebP image." };
  if (file.size > 3 * 1024 * 1024) return { ok: false, error: "Images can be up to 3 MB." };
  const path = `apps/${appId}/${randomUUID()}.${ext}`;
  const { error } = await db().storage.from("media").upload(path, file, { contentType: file.type });
  if (error) return { ok: false, error: "Upload failed. Try again." };
  return { ok: true, path };
}

export async function setLogo(appId: string, path: string): Promise<R> {
  const o = await ownApp(appId);
  if (!o || !path.startsWith(`apps/${appId}/`)) return { ok: false, error: "Not found." };
  await db().from("providers").update({ logo_path: path }).eq("id", appId);
  revalidatePath(`/developers/apps/${appId}`);
  return { ok: true, message: "Logo updated." };
}

const listingSchema = z.object({
  title: z.string().trim().min(2, "Give it a title.").max(100),
  kind: z.enum(["product", "service"]),
  category: z.enum(CATEGORY_SLUGS, "Pick a category."),
  summary: z.string().trim().max(160, "Keep the summary under 160 characters.").default(""),
  description: z.string().trim().max(3000).default(""),
  price_xlm: z.coerce.number("Enter a price.").min(0.1, "The lowest price is 0.1 XLM.").max(100000),
  image_paths: z.array(z.string()).max(6, "Up to 6 photos.").default([]),
  escrow: z.boolean().default(false),
});

export async function saveListing(appId: string, listingId: string | null, input: unknown): Promise<R & { id?: string }> {
  const o = await ownApp(appId);
  if (!o) return { ok: false, error: "Not found." };
  const p = listingSchema.safeParse(input);
  if (!p.success) return { ok: false, error: issue(p.error) };
  if (p.data.image_paths.some((x) => !x.startsWith(`apps/${appId}/`))) return { ok: false, error: "Photo not found." };
  const row = { ...p.data, escrow: p.data.kind === "service" && p.data.escrow, price_xlm: Math.round(p.data.price_xlm * 1e7) / 1e7, updated_at: new Date().toISOString() };
  if (listingId) {
    const { error } = await db().from("listings").update(row).eq("id", listingId).eq("provider_id", appId);
    if (error) return { ok: false, error: "Couldn’t save the listing." };
    revalidatePath(`/developers/apps/${appId}`);
    return { ok: true, message: "Saved.", id: listingId };
  }
  const { data, error } = await db().from("listings").insert({ ...row, provider_id: appId }).select("id").single();
  if (error) return { ok: false, error: "Couldn’t add the listing." };
  revalidatePath(`/developers/apps/${appId}`);
  return { ok: true, message: "Listing added.", id: data.id };
}

export async function setListingStatus(appId: string, listingId: string, status: "active" | "hidden" | "removed"): Promise<R> {
  const o = await ownApp(appId);
  if (!o) return { ok: false, error: "Not found." };
  await db().from("listings").update({ status, updated_at: new Date().toISOString() }).eq("id", listingId).eq("provider_id", appId);
  revalidatePath(`/developers/apps/${appId}`);
  return { ok: true };
}

export async function deliverOrder(appId: string, orderId: string, note: string): Promise<R> {
  const o = await ownApp(appId);
  if (!o) return { ok: false, error: "Not found." };
  const r = await markDelivered(orderId, appId, String(note ?? ""));
  revalidatePath(`/developers/apps/${appId}`);
  return r.ok ? { ok: true, message: "Marked as delivered." } : r;
}

/** Webhook for paid orders. Returns a new signing secret, shown once. */
export async function saveWebhook(appId: string, url: string, rotate: boolean): Promise<R & { secret?: string }> {
  const o = await ownApp(appId);
  if (!o) return { ok: false, error: "Not found." };
  const u = String(url ?? "").trim();
  if (u) {
    try {
      const parsed = new URL(u);
      if (parsed.protocol !== "https:") return { ok: false, error: "Use an https address." };
    } catch {
      return { ok: false, error: "That isn’t a valid link." };
    }
  }
  await db().from("providers").update({ webhook_url: u || null }).eq("id", appId);
  let secret: string | undefined;
  const { data: existing } = await db().from("provider_secrets").select("name").eq("provider_id", appId).eq("name", "webhook").maybeSingle();
  if (u && (rotate || !existing)) {
    secret = `whsec_${randomBytes(24).toString("hex")}`;
    await db().from("provider_secrets").upsert({ provider_id: appId, name: "webhook", value_enc: encrypt(secret), hint: maskSecret(secret), updated_at: new Date().toISOString() });
  }
  revalidatePath(`/developers/apps/${appId}`);
  return { ok: true, message: u ? "Webhook saved." : "Webhook removed.", secret };
}

// ---------- admin ----------

async function admin(): Promise<boolean> {
  return isAdmin(await currentWallet());
}

export async function reviewApp(appId: string, status: "approved" | "rejected" | "suspended" | "pending", note: string): Promise<R> {
  if (!(await admin())) return { ok: false, error: "Admins only." };
  await db()
    .from("providers")
    .update({
      status,
      review_note: String(note ?? "").slice(0, 400) || null,
      ...(status === "approved" ? { approved_at: new Date().toISOString() } : {}),
    })
    .eq("id", appId);
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true };
}

export async function moderateListing(listingId: string, status: "active" | "hidden" | "removed"): Promise<R> {
  if (!(await admin())) return { ok: false, error: "Admins only." };
  await db().from("listings").update({ status }).eq("id", listingId);
  revalidatePath("/admin");
  return { ok: true };
}

const collectionSchema = z.object({
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).default(""),
  listing_ids: z.array(z.uuid()).max(24),
  position: z.coerce.number().int().default(0),
  published: z.boolean().default(true),
});

export async function saveCollection(id: string | null, input: unknown): Promise<R> {
  if (!(await admin())) return { ok: false, error: "Admins only." };
  const p = collectionSchema.safeParse(input);
  if (!p.success) return { ok: false, error: issue(p.error) };
  if (id) await db().from("collections").update(p.data).eq("id", id);
  else {
    const { error } = await db().from("collections").insert({ ...p.data, slug: slugify(p.data.title) || `c-${randomBytes(3).toString("hex")}` });
    if (error) return { ok: false, error: error.code === "23505" ? "A collection with that title exists." : "Couldn’t save." };
  }
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true, message: "Saved." };
}

export async function deleteCollection(id: string): Promise<R> {
  if (!(await admin())) return { ok: false, error: "Admins only." };
  await db().from("collections").delete().eq("id", id);
  revalidatePath("/admin");
  return { ok: true };
}
