import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FollowButton } from "@/components/buyer";
import { AppLogo, ListingCard, Stars } from "@/components/cards";
import { ExternalIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { currentWallet, isAdmin } from "@/lib/auth";
import { appStats, getApp, isFollowing, listingRatings, listListings, reviewsFor } from "@/lib/catalog";
import { categoryName } from "@/lib/categories";
import { shortAddress } from "@/lib/format";
import { xlmPrice } from "@/lib/stellar";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const app = await getApp((await params).slug);
  return { title: app?.name ?? "App", description: app?.tagline };
}

export default async function AppPage({ params }: P) {
  const { slug } = await params;
  const [app, wallet] = await Promise.all([getApp(slug), currentWallet()]);
  const owner = Boolean(app && wallet && app.owner_wallet === wallet);
  if (!app || (app.status !== "approved" && !owner && !isAdmin(wallet))) notFound();
  const [listings, stats, following, reviews, price] = await Promise.all([
    listListings({ appId: app.id, limit: 100 }),
    appStats([app.id]),
    isFollowing(wallet, app.id),
    reviewsFor({ appId: app.id }, 10),
    xlmPrice(),
  ]);
  const ratings = await listingRatings(listings.map((l) => l.id));
  const s = stats[app.id];
  const tryIt = listings.filter((l) => l.price_xlm <= 5).slice(0, 3);

  return (
    <>
      <SiteHeader current="discover" />
      <main className="wrap stack" style={{ padding: "32px 20px 60px", "--gap": "24px" } as React.CSSProperties}>
        {app.status !== "approved" && (
          <p className="note note-amber">
            <span>
              <strong>Preview.</strong> Only you can see this page until Findigo approves the app.
            </span>
          </p>
        )}
        <section className="card row" style={{ alignItems: "flex-start", "--gap": "20px" } as React.CSSProperties}>
          <AppLogo app={app} size={76} />
          <div className="stack" style={{ "--gap": "8px", flex: "1 1 320px" } as React.CSSProperties}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h1 style={{ fontSize: 32 }}>
                {app.name} {app.status === "approved" && <span className="verified" title="Reviewed by Findigo">✓</span>}
              </h1>
              <FollowButton appId={app.id} following={following} signedIn={Boolean(wallet)} />
            </div>
            <p className="muted" style={{ fontSize: 17 }}>
              {app.tagline}
            </p>
            <div className="row help" style={{ "--gap": "16px" } as React.CSSProperties}>
              <Link href={`/c/${app.category}`}>{categoryName(app.category)}</Link>
              <span>{s.purchases} purchases recorded on Stellar</span>
              {s.rating !== null && <Stars rating={s.rating} count={s.reviews} />}
              {app.website && (
                <a href={app.website} target="_blank" rel="noopener noreferrer">
                  Website <ExternalIcon size={13} />
                </a>
              )}
            </div>
          </div>
        </section>

        {app.description && (
          <section className="card stack" style={{ "--gap": "8px" } as React.CSSProperties}>
            <h2 style={{ fontSize: 20 }}>What it does</h2>
            <p style={{ whiteSpace: "pre-line" }}>{app.description}</p>
            {app.payout_wallet && (
              <p className="help">
                Payments go straight to this app’s wallet{" "}
                <a className="mono" href={`https://stellar.expert/explorer/testnet/account/${app.payout_wallet}`} target="_blank" rel="noopener noreferrer">
                  {shortAddress(app.payout_wallet)}
                </a>
                .
              </p>
            )}
          </section>
        )}

        {tryIt.length > 0 && (
          <section className="stack">
            <h2 style={{ fontSize: 22 }}>Try it for 5 XLM or less</h2>
            <div className="listing-grid">
              {tryIt.map((l) => (
                <ListingCard key={l.id} l={l} php={price?.php} rating={ratings[l.id]} />
              ))}
            </div>
          </section>
        )}

        <section className="stack">
          <h2 style={{ fontSize: 22 }}>Everything from {app.name}</h2>
          {listings.length === 0 ? (
            <p className="card empty">No listings yet.</p>
          ) : (
            <div className="listing-grid">
              {listings.map((l) => (
                <ListingCard key={l.id} l={l} php={price?.php} rating={ratings[l.id]} />
              ))}
            </div>
          )}
        </section>

        {reviews.length > 0 && (
          <section className="card stack">
            <h2 style={{ fontSize: 20 }}>Reviews from buyers</h2>
            {reviews.map((r) => (
              <div key={r.id} className="stack" style={{ "--gap": "4px", borderTop: "1px solid var(--line-2)", paddingTop: 10 } as React.CSSProperties}>
                <span className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
                  <Stars rating={r.rating} /> <span className="help">{r.author ? <><strong>{r.author.name}</strong> @{r.author.username}</> : <span className="mono">{shortAddress(r.buyer_wallet)}</span>} · verified purchase</span>
                </span>
                {r.body && <p>{r.body}</p>}
              </div>
            ))}
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
