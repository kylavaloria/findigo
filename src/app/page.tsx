import Link from "next/link";
import { AppCard, ListingCard } from "@/components/cards";
import { ArrowRight, CategoryIcon, SearchIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { BRAND } from "@/lib/brand";
import { appStats, listApprovedApps, listCollections, listingRatings, listListings, trendingApps } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/categories";
import { xlmPrice } from "@/lib/stellar";

export const dynamic = "force-dynamic";

const gap = (g: string) => ({ "--gap": g }) as React.CSSProperties;

export default async function HomePage() {
  const [listings, newApps, trending, collections, price] = await Promise.all([
    listListings({ limit: 24 }),
    listApprovedApps({ newest: true, limit: 6 }),
    trendingApps(6),
    listCollections(),
    xlmPrice(),
  ]);
  const [stats, ratings, collectionItems] = await Promise.all([
    appStats([...new Set([...newApps, ...trending].map((a) => a.id))]),
    listingRatings(listings.map((l) => l.id)),
    Promise.all(collections.slice(0, 3).map((c) => listListings({ ids: c.listing_ids.slice(0, 4) }))),
  ]);
  const cheap = listings.filter((l) => l.price_xlm <= 5).slice(0, 4);
  const php = price?.php ?? null;
  const empty = listings.length === 0 && newApps.length === 0;

  return (
    <>
      <SiteHeader current="discover" />
      <section className="hero">
        <div className="wrap stack" style={gap("18px")}>
          <h1>
            Find Stellar apps. <em>Use them right here.</em>
          </h1>
          <p>Products and services from apps built on Stellar, with one account, one wallet, and receipts anyone can check.</p>
          <form className="search" action="/search" role="search">
            <label htmlFor="q" className="visually-hidden">
              Search
            </label>
            <input id="q" name="q" placeholder="What do you want to do?" />
            <button className="btn btn-primary" type="submit">
              <SearchIcon /> Search
            </button>
          </form>
          {price && (
            <p style={{ fontSize: 14, color: "#bdb9f5" }}>
              1 XLM ≈ ${price.usd.toFixed(3)}
              {php ? ` · ₱${php.toFixed(2)}` : ""} · live price from the Reflector oracle
            </p>
          )}
        </div>
      </section>

      <main className="wrap">
        <section className="section">
          <h2>What do you want to do?</h2>
          <div className="cat-grid">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/c/${c.slug}`} className="cat-tile">
                <span className="icon-tile">
                  <CategoryIcon category={c.slug} />
                </span>
                <strong>{c.name}</strong>
                <span className="help">{c.blurb}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="card row" style={{ background: "var(--amber-tint)", borderColor: "#f5dcae", justifyContent: "space-between" }}>
          <div className="stack" style={{ ...gap("4px"), flex: "1 1 320px" }}>
            <h2 style={{ fontSize: 20 }}>New to web3? Start here.</h2>
            <p className="muted">Set up a free wallet and get test XLM in a few minutes. Nothing here costs real money.</p>
          </div>
          <Link className="btn btn-amber" href="/start">
            Get started <ArrowRight />
          </Link>
        </section>

        {empty && (
          <section className="section">
            <div className="card empty stack" style={{ alignItems: "center" }}>
              <h2 style={{ fontSize: 22, margin: 0 }}>{BRAND.name} just opened</h2>
              <p>No apps are listed yet. Built something on Stellar? Be the first one people find here.</p>
              <Link className="btn btn-primary" href="/developers">
                List your app
              </Link>
            </div>
          </section>
        )}

        {collections.slice(0, 3).map((c, i) =>
          collectionItems[i].length ? (
            <section key={c.id} className="section" style={{ paddingBottom: 0 }}>
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
                <div>
                  <h2 style={{ margin: 0 }}>{c.title}</h2>
                  {c.description && <p className="muted">{c.description}</p>}
                </div>
                <Link href={`/collections/${c.slug}`}>See all</Link>
              </div>
              <div className="listing-grid">
                {collectionItems[i].map((l) => (
                  <ListingCard key={l.id} l={l} php={php} rating={ratings[l.id]} />
                ))}
              </div>
            </section>
          ) : null,
        )}

        {trending.length > 0 && (
          <section className="section" style={{ paddingBottom: 0 }}>
            <h2>Trending this week</h2>
            <p className="muted" style={{ marginTop: -8, marginBottom: 14 }}>
              Ranked by purchases recorded on Stellar, not by who paid for placement.
            </p>
            <div className="grid">
              {trending.map((a) => (
                <AppCard key={a.id} app={a} stats={stats[a.id]} recent={a.recent} />
              ))}
            </div>
          </section>
        )}

        {cheap.length > 0 && (
          <section className="section" style={{ paddingBottom: 0 }}>
            <h2>Try something for 5 XLM or less</h2>
            <div className="listing-grid">
              {cheap.map((l) => (
                <ListingCard key={l.id} l={l} php={php} rating={ratings[l.id]} />
              ))}
            </div>
          </section>
        )}

        {newApps.length > 0 && (
          <section className="section" style={{ paddingBottom: 0 }}>
            <h2>New on {BRAND.name}</h2>
            <div className="grid">
              {newApps.map((a) => (
                <AppCard key={a.id} app={a} stats={stats[a.id]} />
              ))}
            </div>
          </section>
        )}

        {listings.length > 0 && (
          <section className="section">
            <h2>Latest</h2>
            <div className="listing-grid">
              {listings.slice(0, 12).map((l) => (
                <ListingCard key={l.id} l={l} php={php} rating={ratings[l.id]} />
              ))}
            </div>
          </section>
        )}

        <section className="section card row" style={{ marginBottom: 40, justifyContent: "space-between" }}>
          <div className="stack" style={{ ...gap("6px"), flex: "1 1 320px" }}>
            <h2 style={{ margin: 0, fontSize: 22 }}>Built an app on Stellar?</h2>
            <p className="muted">List your products and services here and reach people who are curious about web3, without building your own marketplace or checkout.</p>
          </div>
          <Link className="btn btn-primary" href="/developers">
            List your app <ArrowRight />
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
