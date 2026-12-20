import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppCard, ListingCard } from "@/components/cards";
import { CategoryIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { appStats, listApprovedApps, listingRatings, listListings } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/categories";
import { xlmPrice } from "@/lib/stellar";

type P = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { category } = await params;
  return { title: CATEGORIES.find((c) => c.slug === category)?.name ?? "Category" };
}

export default async function CategoryPage({ params }: P) {
  const { category } = await params;
  const cat = CATEGORIES.find((c) => c.slug === category);
  if (!cat) notFound();
  const [apps, listings, price] = await Promise.all([listApprovedApps({ category }), listListings({ category, limit: 60 }), xlmPrice()]);
  const [stats, ratings] = await Promise.all([appStats(apps.map((a) => a.id)), listingRatings(listings.map((l) => l.id))]);
  return (
    <>
      <SiteHeader current="discover" />
      <main className="wrap stack" style={{ padding: "32px 20px 60px", "--gap": "26px" } as React.CSSProperties}>
        <nav className="chips" aria-label="Categories">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} className="chip" href={`/c/${c.slug}`} aria-current={c.slug === category ? "true" : undefined}>
              <CategoryIcon category={c.slug} size={16} /> {c.name}
            </Link>
          ))}
        </nav>
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <h1 style={{ fontSize: 34 }}>{cat.name}</h1>
          <p className="muted">{cat.blurb}</p>
        </div>
        {apps.length === 0 && listings.length === 0 ? (
          <div className="card empty stack" style={{ alignItems: "center" }}>
            <p>No apps here yet.</p>
            <Link className="btn btn-primary" href="/developers">
              List your app in {cat.name}
            </Link>
          </div>
        ) : null}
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
