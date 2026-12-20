import type { Metadata } from "next";
import Link from "next/link";
import { AppCard, ListingCard } from "@/components/cards";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { requireWallet } from "@/lib/auth";
import { APP_COLS, appStats, followedAppIds, listingRatings, listListings, type App } from "@/lib/catalog";
import { xlmPrice } from "@/lib/stellar";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Following" };

export default async function FollowingPage() {
  const wallet = await requireWallet("/me/following");
  const ids = await followedAppIds(wallet);
  const [{ data: apps }, price] = await Promise.all([
    ids.length ? db().from("providers").select(APP_COLS).in("id", ids).eq("status", "approved") : Promise.resolve({ data: [] }),
    xlmPrice(),
  ]);
  const listings = (await Promise.all(ids.map((id) => listListings({ appId: id, limit: 8 })))).flat().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const [stats, ratings] = await Promise.all([appStats(ids), listingRatings(listings.map((l) => l.id))]);
  return (
    <>
      <SiteHeader current="following" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", "--gap": "24px" } as React.CSSProperties}>
        <h1 style={{ fontSize: 34 }}>Following</h1>
        {ids.length === 0 ? (
          <div className="card empty stack" style={{ alignItems: "center" }}>
            <p>Follow apps to see their new products and services here.</p>
            <Link className="btn btn-primary" href="/">
              Discover apps
            </Link>
          </div>
        ) : (
          <>
            <section className="stack">
              <h2 style={{ fontSize: 22 }}>New from apps you follow</h2>
              {listings.length === 0 ? (
                <p className="muted">Nothing new yet.</p>
              ) : (
                <div className="listing-grid">
                  {listings.slice(0, 24).map((l) => (
                    <ListingCard key={l.id} l={l} php={price?.php} rating={ratings[l.id]} />
                  ))}
                </div>
              )}
            </section>
            <section className="stack">
              <h2 style={{ fontSize: 22 }}>Apps</h2>
              <div className="grid">
                {((apps ?? []) as App[]).map((a) => (
                  <AppCard key={a.id} app={a} stats={stats[a.id]} />
                ))}
              </div>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
