import Link from "next/link";
import { AppCard, ListingCard } from "@/components/cards";
import { CategoryIcon, ExternalIcon, Logo, SearchIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { BRAND } from "@/lib/brand";
import { appStats, listApprovedApps, listCollections, listingRatings, listListings, trendingApps } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/categories";
import { mediaUrl, xlm } from "@/lib/media";
import { xlmPrice } from "@/lib/stellar";

export const dynamic = "force-dynamic";

function Band({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 className="band" id={id}>
      {children}
    </h2>
  );
}

const TOOLS = [
  ["Reflector", "Live XLM prices in USD and PHP", "https://reflector.network"],
  ["Trustless Work", "Escrow for services", "https://www.trustlesswork.com"],
  ["Cavos", "Wallets from a Google or email sign-in", "https://cavos.xyz"],
  ["Varial", "Bring your own Stellar wallet", "https://varialwallet.com"],
] as const;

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
  const featured = listings.find((l) => l.image_paths.length > 0) ?? null;
  const featuredImg = featured ? mediaUrl(featured.image_paths[0]) : null;

  return (
    <>
      <SiteHeader current="discover" />
      <main className="shell">
        <section className={`hero-panel ${featuredImg ? "has-photo" : ""}`}>
          {featuredImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="hero-photo" src={featuredImg} alt="" />
          ) : (
            <span className="hero-mark" aria-hidden>
              <Logo size={520} />
            </span>
          )}
          <div className="hero-card">
            <h1>Find Stellar apps. Use them right here.</h1>
            <p>Products and services from apps built on Stellar, with one account, one wallet and receipts anyone can check.</p>
            <form className="search" action="/search" role="search">
              <label htmlFor="q" className="visually-hidden">
                Search
              </label>
              <input id="q" name="q" placeholder="What do you want to do?" />
              <button className="btn btn-primary" type="submit" aria-label="Search">
                <SearchIcon size={18} />
              </button>
            </form>
            <Link className="text-link" href="/start">
              New to web3? Start here
            </Link>
          </div>
          {featured && (
            <Link className="hero-feature" href={`/l/${featured.id}`}>
              <span className="help">Featured</span>
              <strong>{featured.title}</strong>
              <span>
                {featured.app.name} · {xlm(featured.price_xlm)}
              </span>
            </Link>
          )}
        </section>

        <Band>What do you want to do?</Band>
        <section className="bento" aria-label="Categories">
          {CATEGORIES.map((c, i) => (
            <Link key={c.slug} href={`/c/${c.slug}`} className={`bento-tile ${i === 0 || i === 5 ? "tile-dark" : i === 3 ? "tile-indigo" : ""}`}>
              <CategoryIcon category={c.slug} size={26} />
              <span className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
                <strong>{c.name}</strong>
                <span className="tile-text">{c.blurb}</span>
                <span className="text-link">Browse</span>
              </span>
            </Link>
          ))}
        </section>

        {listings.length === 0 && newApps.length === 0 && (
          <section className="split">
            <div className="panel panel-soft stack" style={{ "--gap": "14px", gridColumn: "1 / -1", minHeight: 220 } as React.CSSProperties}>
              <p className="big">{BRAND.name} just opened.</p>
              <p className="muted">No apps are listed yet. Built something on Stellar? Be the first one people find here.</p>
              <Link className="text-link" href="/developers">
                List your app
              </Link>
            </div>
          </section>
        )}

        {collections.slice(0, 3).map((c, i) =>
          collectionItems[i].length ? (
            <section key={c.id} className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
              <Band>
                <Link href={`/collections/${c.slug}`}>{c.title}</Link>
              </Band>
              <div className="listing-grid">
                {collectionItems[i].map((l) => (
                  <ListingCard key={l.id} l={l} php={php} rating={ratings[l.id]} />
                ))}
              </div>
            </section>
          ) : null,
        )}

        {trending.length > 0 && (
          <section className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
            <Band>Trending this week</Band>
            <p className="band-note">Ranked by purchases recorded on Stellar. Placement can’t be bought.</p>
            <div className="grid">
              {trending.map((a) => (
                <AppCard key={a.id} app={a} stats={stats[a.id]} recent={a.recent} />
              ))}
            </div>
          </section>
        )}

        {cheap.length > 0 && (
          <section className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
            <Band>Try something for 5 XLM or less</Band>
            <div className="listing-grid">
              {cheap.map((l) => (
                <ListingCard key={l.id} l={l} php={php} rating={ratings[l.id]} />
              ))}
            </div>
          </section>
        )}

        {newApps.length > 0 && (
          <section className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
            <Band>New on {BRAND.name}</Band>
            <div className="grid">
              {newApps.map((a) => (
                <AppCard key={a.id} app={a} stats={stats[a.id]} />
              ))}
            </div>
          </section>
        )}

        {listings.length > 0 && (
          <section className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
            <Band>Latest</Band>
            <div className="listing-grid">
              {listings.slice(0, 12).map((l) => (
                <ListingCard key={l.id} l={l} php={php} rating={ratings[l.id]} />
              ))}
            </div>
          </section>
        )}

        <Band>How it works</Band>
        <section className="split">
          <div className="panel panel-soft stack" style={{ "--gap": "18px" } as React.CSSProperties}>
            <p className="big">One account for every Stellar app.</p>
            <p className="muted" style={{ maxWidth: 460 }}>
              Sign in once with Google, email or your own wallet. Pay apps directly, keep every receipt in one place, and book services with your money held in escrow
              until the job is done.
            </p>
            <Link className="text-link" href="/start">
              See how to start
            </Link>
          </div>
          <div className="panel panel-dark stack" style={{ "--gap": "18px", justifyContent: "space-between" } as React.CSSProperties}>
            <p className="big">Every purchase is a Stellar payment you can check.</p>
            {price ? (
              <p>
                1 XLM ≈ ${price.usd.toFixed(3)}
                {php ? ` · ₱${php.toFixed(2)}` : ""}
                <span className="help-light"> · live from the Reflector oracle</span>
              </p>
            ) : (
              <p className="help-light">Prices come live from the Reflector oracle.</p>
            )}
          </div>
        </section>

        <section className="tool-row" aria-label="Built with">
          {TOOLS.map(([name, what, href]) => (
            <a key={name} className="tool" href={href} target="_blank" rel="noopener noreferrer">
              <span>
                <strong>{name}</strong>
                <span className="help">{what}</span>
              </span>
              <ExternalIcon size={14} />
            </a>
          ))}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
