import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyForm } from "@/components/buyer";
import { usd, usdcFor } from "@/lib/escrow-math";
import { AppLogo, ListingCard, Stars } from "@/components/cards";
import { CategoryIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { currentWallet, isAdmin } from "@/lib/auth";
import { getApp, getListing, listingRatings, listListings, reviewsFor } from "@/lib/catalog";
import { categoryName } from "@/lib/categories";
import { shortAddress } from "@/lib/format";
import { mediaUrl, xlm } from "@/lib/media";
import { xlmPrice } from "@/lib/stellar";
import { db } from "@/lib/supabase";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const l = await getListing((await params).id);
  return { title: l?.title ?? "Listing", description: l?.summary };
}

export default async function ListingPage({ params }: P) {
  const { id } = await params;
  const [l, wallet] = await Promise.all([getListing(id), currentWallet()]);
  if (!l) notFound();
  const app = await getApp(l.provider_id);
  const owner = Boolean(app && wallet && app.owner_wallet === wallet);
  const visible = l.status === "active" && l.app.status === "approved";
  if (!app || (!visible && !owner && !isAdmin(wallet))) notFound();
  if (visible && !owner) await db().rpc("bump_listing_views", { p_id: l.id });
  const [price, reviews, ratings, more] = await Promise.all([
    xlmPrice(),
    reviewsFor({ listingId: l.id }, 20),
    listingRatings([l.id]),
    listListings({ appId: app.id, limit: 5 }),
  ]);
  const images = l.image_paths.map(mediaUrl).filter(Boolean) as string[];
  const r = ratings[l.id];
  const others = more.filter((m) => m.id !== l.id).slice(0, 4);

  return (
    <>
      <SiteHeader current="discover" />
      <main className="wrap stack" style={{ padding: "28px 20px 60px", "--gap": "26px" } as React.CSSProperties}>
        <nav className="help" aria-label="Breadcrumb">
          <Link href={`/c/${l.category}`}>{categoryName(l.category)}</Link> › <Link href={`/apps/${app.slug}`}>{app.name}</Link>
        </nav>
        {!visible && (
          <p className="note note-amber">
            <span>
              <strong>Preview.</strong> Buyers can’t see this yet ({l.status !== "active" ? "listing hidden" : "app waiting for approval"}).
            </span>
          </p>
        )}
        <div style={{ display: "grid", gap: 28, gridTemplateColumns: "repeat(auto-fit, minmax(min(380px, 100%), 1fr))", alignItems: "start" }}>
          <div className="gallery">
            {images.length ? (
              // eslint-disable-next-line @next/next/no-img-element
              images.map((src) => <img key={src} src={src} alt="" />)
            ) : (
              <div className="listing-img" style={{ borderRadius: 16 }}>
                <span className="listing-img-empty">
                  <CategoryIcon category={l.category} size={56} />
                </span>
              </div>
            )}
          </div>
          <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
            <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
              <span className="pill" style={{ alignSelf: "flex-start" }}>
                {l.kind === "service" ? "Service" : "Product"}
              </span>
              <h1 style={{ fontSize: 32 }}>{l.title}</h1>
              {l.summary && <p className="muted" style={{ fontSize: 17 }}>{l.summary}</p>}
              {r && <Stars rating={r.rating} count={r.count} />}
            </div>
            <div className="card stack" style={{ "--gap": "14px" } as React.CSSProperties}>
              <div>
                <p style={{ fontSize: 30, fontWeight: 700, fontFamily: "var(--font-head)" }}>{xlm(l.price_xlm)}</p>
                {price && (
                  <p className="help">
                    ≈ ${(l.price_xlm * price.usd).toFixed(2)}
                    {price.php ? ` · ₱${(l.price_xlm * price.php).toFixed(2)}` : ""} at Reflector’s current price
                  </p>
                )}
              </div>
              {owner ? (
                <p className="note">
                  <span>This is your listing.</span>
                </p>
              ) : !visible ? null : wallet ? (
                <BuyForm listingId={l.id} kind={l.kind} />
              ) : (
                <Link className="btn btn-primary btn-block" href={`/sign-in?next=/l/${l.id}`}>
                  Sign in to {l.kind === "service" ? "book" : "buy"}
                </Link>
              )}
              {l.escrow ? (
                <div className="note note-green">
                  <span>
                    <strong>Escrow protected.</strong> You pay {price ? `about ${usd(usdcFor(l.price_xlm, price.usd))} ` : ""}in USDC into a Trustless Work escrow on Stellar. {app.name} gets it only when you confirm it’s done. If something goes wrong, Findigo decides.
                  </span>
                </div>
              ) : (
                <p className="help">You pay {app.name} directly from your wallet. Your receipt is recorded on Stellar.</p>
              )}
            </div>
            <Link href={`/apps/${app.slug}`} className="card card-link row" style={{ flexWrap: "nowrap" }}>
              <AppLogo app={app} />
              <div>
                <strong>
                  {app.name} {app.status === "approved" && <span className="verified">✓</span>}
                </strong>
                <p className="help">{app.tagline}</p>
              </div>
            </Link>
          </div>
        </div>

        {l.description && (
          <section className="card stack" style={{ "--gap": "8px" } as React.CSSProperties}>
            <h2 style={{ fontSize: 20 }}>Details</h2>
            <p style={{ whiteSpace: "pre-line" }}>{l.description}</p>
          </section>
        )}

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Reviews</h2>
          {reviews.length === 0 ? (
            <p className="muted">No reviews yet. Only people who bought this can review it.</p>
          ) : (
            reviews.map((rv) => (
              <div key={rv.id} className="stack" style={{ "--gap": "4px", borderTop: "1px solid var(--line-2)", paddingTop: 10 } as React.CSSProperties}>
                <span className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
                  <Stars rating={rv.rating} /> <span className="help">{rv.author ? <><strong>{rv.author.name}</strong> @{rv.author.username}</> : <span className="mono">{shortAddress(rv.buyer_wallet)}</span>} · verified purchase</span>
                </span>
                {rv.body && <p>{rv.body}</p>}
              </div>
            ))
          )}
        </section>

        {others.length > 0 && (
          <section className="stack">
            <h2 style={{ fontSize: 22 }}>More from {app.name}</h2>
            <div className="listing-grid">
              {others.map((o) => (
                <ListingCard key={o.id} l={o} php={price?.php} />
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
