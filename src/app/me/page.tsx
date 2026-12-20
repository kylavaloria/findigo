import type { Metadata } from "next";
import Link from "next/link";
import { ReviewForm } from "@/components/buyer";
import { EscrowBuyerActions } from "@/components/escrow";
import { AppCard, ListingCard } from "@/components/cards";
import { ProfileForm } from "@/components/profile";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { ExternalIcon } from "@/components/icons";
import { requireWallet } from "@/lib/auth";
import { APP_COLS, appStats, followedAppIds, listingRatings, listListings, type App } from "@/lib/catalog";
import { usd } from "@/lib/escrow-math";
import { mediaUrl, xlm } from "@/lib/media";
import { ordersOf } from "@/lib/orders";
import { getProfile, initials } from "@/lib/profiles";
import { publicEnv } from "@/lib/env";
import { xlmPrice } from "@/lib/stellar";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "My Profile" };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" }) : "");

const TABS = [
  ["purchases", "Purchases"],
  ["following", "Following"],
  ["edit", "Edit profile"],
] as const;

export default async function MePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: t } = await searchParams;
  const tab = TABS.find(([k]) => k === t)?.[0] ?? "purchases";
  const wallet = await requireWallet(`/me${t ? `?tab=${t}` : ""}`);
  const profile = (await getProfile(wallet))!;
  const net = publicEnv.network === "mainnet" ? "public" : "testnet";
  return (
    <>
      <SiteHeader current="me" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", maxWidth: 960, "--gap": "22px" } as React.CSSProperties}>
        <section className="row" style={{ flexWrap: "nowrap", alignItems: "center", "--gap": "16px" } as React.CSSProperties}>
          <span className="avatar" aria-hidden>
            {initials(profile.name)}
          </span>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ fontSize: 32 }}>{profile.name}</h1>
            <p className="muted">@{profile.username}</p>
            <p className="help mono" style={{ wordBreak: "break-all" }}>
              {wallet}{" "}
              <a href={`https://stellar.expert/explorer/${net}/account/${wallet}`} target="_blank" rel="noopener noreferrer" aria-label="View wallet on Stellar">
                <ExternalIcon size={12} />
              </a>
            </p>
          </div>
        </section>
        <nav className="tabs" aria-label="Profile">
          {TABS.map(([k, label]) => (
            <Link key={k} href={`/me?tab=${k}`} aria-current={tab === k ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        {tab === "purchases" && <Purchases wallet={wallet} />}
        {tab === "following" && <Following wallet={wallet} />}
        {tab === "edit" && (
          <section className="card" style={{ maxWidth: 480 }}>
            <ProfileForm initial={{ name: profile.name, username: profile.username }} />
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

async function Purchases({ wallet }: { wallet: string }) {
  const orders = await ordersOf({ buyer: wallet });
  const { data: reviewed } = await db().from("reviews").select("order_id").eq("buyer_wallet", wallet);
  const done = new Set((reviewed ?? []).map((r) => r.order_id));
  return (
    <div className="stack">
      <p className="muted">Everything you bought on Findigo, from every app, each with a receipt recorded on Stellar.</p>
      {orders.length === 0 ? (
      <div className="card empty stack" style={{ alignItems: "center" }}>
        <p>Nothing yet.</p>
        <Link className="btn btn-primary" href="/">
          Discover apps
        </Link>
      </div>
        ) : (
      orders.map((o) => {
        const img = mediaUrl(o.listing?.image_paths?.[0]);
        return (
          <article key={o.id} className="card stack" style={{ "--gap": "12px" } as React.CSSProperties}>
            <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img} alt="" width={64} height={64} style={{ borderRadius: 12, objectFit: "cover", width: 64, height: 64 }} />
              ) : null}
              <div style={{ flex: 1 }}>
                <Link href={`/l/${o.listing_id}`} style={{ fontWeight: 700 }}>
                  {o.listing?.title}
                </Link>
                <p className="help">
                  {o.app?.name} · {when(o.paid_at)} · {o.method === "escrow" ? `${usd(o.amount_usdc ?? 0)} USDC in escrow` : xlm(o.amount_xlm)}
                </p>
              </div>
              <StatusPill
                      status={o.status === "delivered" || o.escrow_status === "released" ? "succeeded" : "pending"}
                      label={o.escrow_status === "released" ? "Released" : o.escrow_status === "disputed" ? "In dispute" : o.escrow_status === "resolved" ? "Settled" : o.status === "delivered" ? "Delivered" : o.method === "escrow" ? "In escrow" : "Paid"}
                    />
            </div>
            {o.delivery_note && (
              <p className="note">
                <span>
                  <strong>{o.app?.name}:</strong> {o.delivery_note}
                </span>
              </p>
            )}
            <div className="row">
              <Link className="btn btn-sm" href={`/receipts/${o.id}`}>
                Receipt
              </Link>
            </div>
            {o.method === "escrow" && o.escrow_status === "funded" && <EscrowBuyerActions orderId={o.id} wallet={wallet} appName={o.app?.name ?? "the seller"} />}
            {!done.has(o.id) && (
              <details>
                <summary style={{ cursor: "pointer", fontWeight: 600, color: "var(--indigo)" }}>Rate this purchase</summary>
                <div style={{ paddingTop: 10 }}>
                  <ReviewForm orderId={o.id} />
                </div>
              </details>
            )}
          </article>
        );
      })
        )}
    </div>
  );
}

async function Following({ wallet }: { wallet: string }) {
  const ids = await followedAppIds(wallet);
  const [{ data: apps }, price] = await Promise.all([
    ids.length ? db().from("providers").select(APP_COLS).in("id", ids).eq("status", "approved") : Promise.resolve({ data: [] }),
    xlmPrice(),
  ]);
  const listings = (await Promise.all(ids.map((id) => listListings({ appId: id, limit: 8 })))).flat().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const [stats, ratings] = await Promise.all([appStats(ids), listingRatings(listings.map((l) => l.id))]);
  return (
    <div className="stack" style={{ "--gap": "24px" } as React.CSSProperties}>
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
    </div>
  );
}
