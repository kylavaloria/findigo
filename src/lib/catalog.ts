import "server-only";
import { profilesOf } from "./profiles";
import { db, dbError } from "./supabase";

export type AppStatus = "pending" | "approved" | "rejected" | "suspended";

export type App = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  website: string | null;
  owner_wallet: string | null;
  payout_wallet: string | null;
  logo_path: string | null;
  webhook_url: string | null;
  status: AppStatus;
  review_note: string | null;
  approved_at: string | null;
  created_at: string;
};

export type Listing = {
  id: string;
  provider_id: string;
  title: string;
  kind: "product" | "service";
  category: string;
  summary: string;
  description: string;
  price_xlm: number;
  image_paths: string[];
  status: "active" | "hidden" | "removed";
  views: number;
  created_at: string;
  /** Services only: the payment is held in a Trustless Work escrow until the buyer confirms. */
  escrow: boolean;
};

export type ListingWithApp = Listing & { app: Pick<App, "id" | "slug" | "name" | "logo_path" | "status"> };

export const APP_COLS =
  "id, slug, name, tagline, description, category, website, owner_wallet, payout_wallet, logo_path, webhook_url, status, review_note, approved_at, created_at";
export const LISTING_COLS = "id, provider_id, title, kind, category, summary, description, price_xlm, image_paths, status, views, created_at, escrow";
const APP_SHORT = "id, slug, name, logo_path, status";

const num = (l: Listing): Listing => ({ ...l, price_xlm: Number(l.price_xlm) });

/** Listings people can see: active, from approved apps. */
export async function listListings(f: { category?: string; q?: string; appId?: string; ids?: string[]; limit?: number; maxPrice?: number } = {}): Promise<ListingWithApp[]> {
  let q = db()
    .from("listings")
    .select(`${LISTING_COLS}, app:providers!inner(${APP_SHORT})`)
    .eq("status", "active")
    .eq("app.status", "approved")
    .order("created_at", { ascending: false })
    .limit(f.limit ?? 60);
  if (f.category) q = q.eq("category", f.category);
  if (f.appId) q = q.eq("provider_id", f.appId);
  if (f.ids) q = q.in("id", f.ids.length ? f.ids : ["00000000-0000-0000-0000-000000000000"]);
  if (f.maxPrice) q = q.lte("price_xlm", f.maxPrice);
  if (f.q) {
    const term = f.q.replace(/[%,()]/g, " ").trim().slice(0, 60);
    if (term) q = q.or(`title.ilike.%${term}%,summary.ilike.%${term}%,description.ilike.%${term}%`);
  }
  const { data, error } = await q;
  if (error) throw dbError(error);
  return (data ?? []).map((r) => num(r as unknown as ListingWithApp) as ListingWithApp);
}

export async function listApprovedApps(f: { category?: string; q?: string; limit?: number; newest?: boolean } = {}): Promise<App[]> {
  let q = db()
    .from("providers")
    .select(APP_COLS)
    .eq("status", "approved")
    .order(f.newest ? "approved_at" : "name", { ascending: !f.newest, nullsFirst: false })
    .limit(f.limit ?? 100);
  if (f.category) q = q.eq("category", f.category);
  if (f.q) {
    const term = f.q.replace(/[%,()]/g, " ").trim().slice(0, 60);
    if (term) q = q.or(`name.ilike.%${term}%,tagline.ilike.%${term}%,description.ilike.%${term}%`);
  }
  const { data, error } = await q;
  if (error) throw dbError(error);
  return (data ?? []) as App[];
}

export async function getApp(idOrSlug: string): Promise<App | null> {
  const isId = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const { data } = await db().from("providers").select(APP_COLS).eq(isId ? "id" : "slug", idOrSlug).maybeSingle();
  return (data as App | null) ?? null;
}

export async function listAppsOwnedBy(wallet: string): Promise<App[]> {
  const { data, error } = await db().from("providers").select(APP_COLS).eq("owner_wallet", wallet).order("created_at", { ascending: false });
  if (error) throw dbError(error);
  return (data ?? []) as App[];
}

export async function getListing(id: string): Promise<ListingWithApp | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("listings").select(`${LISTING_COLS}, app:providers!inner(${APP_SHORT})`).eq("id", id).maybeSingle();
  return data ? (num(data as unknown as ListingWithApp) as ListingWithApp) : null;
}

export async function listingsOfApp(appId: string, includeHidden = false): Promise<Listing[]> {
  let q = db().from("listings").select(LISTING_COLS).eq("provider_id", appId).neq("status", "removed").order("created_at", { ascending: false });
  if (!includeHidden) q = q.eq("status", "active");
  const { data, error } = await q;
  if (error) throw dbError(error);
  return (data ?? []).map((l) => num(l as Listing));
}

export type Stats = { purchases: number; rating: number | null; reviews: number };

/** Paid purchases and ratings per app, from orders recorded on Stellar. */
export async function appStats(appIds: string[]): Promise<Record<string, Stats>> {
  if (!appIds.length) return {};
  const [{ data: orders }, { data: reviews }] = await Promise.all([
    db().from("orders").select("provider_id").in("provider_id", appIds).in("status", ["paid", "delivered"]).limit(10000),
    db().from("reviews").select("provider_id, rating").in("provider_id", appIds).limit(10000),
  ]);
  const out: Record<string, Stats> = Object.fromEntries(appIds.map((id) => [id, { purchases: 0, rating: null, reviews: 0 }]));
  for (const o of orders ?? []) out[o.provider_id].purchases++;
  const sums: Record<string, number> = {};
  for (const r of reviews ?? []) {
    out[r.provider_id].reviews++;
    sums[r.provider_id] = (sums[r.provider_id] ?? 0) + r.rating;
  }
  for (const id of appIds) if (out[id].reviews) out[id].rating = Math.round((sums[id] / out[id].reviews) * 10) / 10;
  return out;
}

export async function listingRatings(listingIds: string[]): Promise<Record<string, { rating: number; count: number }>> {
  if (!listingIds.length) return {};
  const { data } = await db().from("reviews").select("listing_id, rating").in("listing_id", listingIds).limit(10000);
  const acc: Record<string, { sum: number; count: number }> = {};
  for (const r of data ?? []) {
    acc[r.listing_id] ??= { sum: 0, count: 0 };
    acc[r.listing_id].sum += r.rating;
    acc[r.listing_id].count++;
  }
  return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, { rating: Math.round((v.sum / v.count) * 10) / 10, count: v.count }]));
}

/** Apps ranked by purchases recorded in the last 7 days (not by who paid for placement). */
export async function trendingApps(limit = 6): Promise<(App & { recent: number })[]> {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data } = await db().from("orders").select("provider_id").in("status", ["paid", "delivered"]).gte("paid_at", since).limit(10000);
  const counts: Record<string, number> = {};
  for (const o of data ?? []) counts[o.provider_id] = (counts[o.provider_id] ?? 0) + 1;
  const ids = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  if (!ids.length) return [];
  const { data: apps } = await db().from("providers").select(APP_COLS).in("id", ids).eq("status", "approved");
  return ((apps ?? []) as App[]).map((a) => ({ ...a, recent: counts[a.id] })).sort((a, b) => b.recent - a.recent);
}

export type Collection = { id: string; slug: string; title: string; description: string; listing_ids: string[]; position: number; published: boolean };

export async function listCollections(includeDrafts = false): Promise<Collection[]> {
  let q = db().from("collections").select("id, slug, title, description, listing_ids, position, published").order("position").order("created_at");
  if (!includeDrafts) q = q.eq("published", true);
  const { data } = await q;
  return (data ?? []) as Collection[];
}

export async function getCollection(slug: string): Promise<Collection | null> {
  const { data } = await db().from("collections").select("id, slug, title, description, listing_ids, position, published").eq("slug", slug).eq("published", true).maybeSingle();
  return (data as Collection | null) ?? null;
}

export async function isFollowing(wallet: string | null, appId: string): Promise<boolean> {
  if (!wallet) return false;
  const { data } = await db().from("follows").select("provider_id").eq("wallet", wallet).eq("provider_id", appId).maybeSingle();
  return Boolean(data);
}

export async function followedAppIds(wallet: string): Promise<string[]> {
  const { data } = await db().from("follows").select("provider_id").eq("wallet", wallet);
  return (data ?? []).map((f) => f.provider_id);
}

export type Review = { id: string; rating: number; body: string; buyer_wallet: string; created_at: string; listing_id: string; author: { name: string; username: string } | null };

export async function reviewsFor(f: { listingId?: string; appId?: string }, limit = 20): Promise<Review[]> {
  let q = db().from("reviews").select("id, rating, body, buyer_wallet, created_at, listing_id").order("created_at", { ascending: false }).limit(limit);
  if (f.listingId) q = q.eq("listing_id", f.listingId);
  if (f.appId) q = q.eq("provider_id", f.appId);
  const { data } = await q;
  const rows = (data ?? []) as Omit<Review, "author">[];
  const people = await profilesOf(rows.map((r) => r.buyer_wallet));
  return rows.map((r) => {
    const p = people[r.buyer_wallet];
    return { ...r, author: p ? { name: p.name, username: p.username } : null };
  });
}
