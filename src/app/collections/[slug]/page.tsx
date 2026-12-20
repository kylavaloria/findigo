import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingCard } from "@/components/cards";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { getCollection, listingRatings, listListings } from "@/lib/catalog";
import { xlmPrice } from "@/lib/stellar";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: (await getCollection((await params).slug))?.title ?? "Collection" };
}

export default async function CollectionPage({ params }: P) {
  const c = await getCollection((await params).slug);
  if (!c) notFound();
  const [listings, price] = await Promise.all([listListings({ ids: c.listing_ids }), xlmPrice()]);
  const ordered = c.listing_ids.map((id) => listings.find((l) => l.id === id)).filter(Boolean) as typeof listings;
  const ratings = await listingRatings(ordered.map((l) => l.id));
  return (
    <>
      <SiteHeader current="discover" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", "--gap": "22px" } as React.CSSProperties}>
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <span className="pill pill-indigo" style={{ alignSelf: "flex-start" }}>
            Collection
          </span>
          <h1 style={{ fontSize: 34 }}>{c.title}</h1>
          {c.description && <p className="muted">{c.description}</p>}
        </div>
        {ordered.length === 0 ? (
          <p className="card empty">Nothing here yet.</p>
        ) : (
          <div className="listing-grid">
            {ordered.map((l) => (
              <ListingCard key={l.id} l={l} php={price?.php} rating={ratings[l.id]} />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
