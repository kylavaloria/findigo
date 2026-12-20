import type { Metadata } from "next";
import Link from "next/link";
import { AppCard, ListingCard } from "@/components/cards";
import { SearchIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { appStats, listApprovedApps, listingRatings, listListings } from "@/lib/catalog";
import { xlmPrice } from "@/lib/stellar";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const [apps, listings, price] = await Promise.all([q ? listApprovedApps({ q, limit: 12 }) : [], q ? listListings({ q, limit: 40 }) : [], xlmPrice()]);
  const [stats, ratings] = await Promise.all([appStats(apps.map((a) => a.id)), listingRatings(listings.map((l) => l.id))]);
  return (
    <>
      <SiteHeader current="discover" />
      <main className="wrap stack" style={{ padding: "32px 20px 60px", "--gap": "24px" } as React.CSSProperties}>
        <form className="search" action="/search" role="search" style={{ boxShadow: "none", border: "1px solid var(--line)" }}>
          <label htmlFor="q" className="visually-hidden">
            Search
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="What do you want to do?" />
          <button className="btn btn-primary" type="submit">
            <SearchIcon /> Search
          </button>
        </form>
        {q && apps.length === 0 && listings.length === 0 && (
          <p className="card empty">
            Nothing matches “{q}” yet. <Link href="/">Browse categories</Link>
          </p>
        )}
        {apps.length > 0 && (
          <section className="stack">
            <h2 style={{ fontSize: 22 }}>Apps</h2>
            <div className="grid">
              {apps.map((a) => (
                <AppCard key={a.id} app={a} stats={stats[a.id]} />
              ))}
            </div>
          </section>
        )}
        {listings.length > 0 && (
          <section className="stack">
            <h2 style={{ fontSize: 22 }}>Products and services</h2>
            <div className="listing-grid">
              {listings.map((l) => (
                <ListingCard key={l.id} l={l} php={price?.php} rating={ratings[l.id]} />
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
