import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppLogo, Stars } from "@/components/cards";
import { PayoutUsdcSetup } from "@/components/escrow";
import { usd } from "@/lib/escrow-math";
import { AppForm, DeliverForm, ListingEditor, ListingStatusButtons, LogoUpload, WebhookForm } from "@/components/dev";
import { ExternalIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { isAdmin, requireWallet } from "@/lib/auth";
import { appStats, getApp, listingRatings, listingsOfApp } from "@/lib/catalog";
import { categoryName } from "@/lib/categories";
import { shortAddress } from "@/lib/format";
import { mediaUrl, xlm } from "@/lib/media";
import { ordersOf } from "@/lib/orders";
import { profilesOf } from "@/lib/profiles";
import { explorerTx } from "@/lib/stellar";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "App dashboard" };

const TABS = [
  ["listings", "Listings"],
  ["orders", "Orders"],
  ["insights", "Insights"],
  ["profile", "Profile"],
  ["integration", "Integration"],
] as const;

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }) : "");

export default async function AppDashboard({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; new?: string }> }) {
  const { id } = await params;
  const { tab: t, new: fresh } = await searchParams;
  const wallet = await requireWallet(`/developers/apps/${id}`);
  const app = await getApp(id);
  if (!app || (app.owner_wallet !== wallet && !isAdmin(wallet))) notFound();
  const tab = TABS.find(([k]) => k === t)?.[0] ?? "listings";
  const base = `/developers/apps/${app.id}`;
  const mediaBase = (mediaUrl("x") ?? "").replace(/\/x$/, "");

  return (
    <>
      <SiteHeader current="developers" />
      <main className="wrap stack" style={{ padding: "30px 20px 60px", "--gap": "20px" } as React.CSSProperties}>
        <Link href="/developers">← Your apps</Link>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <AppLogo app={app} size={56} />
            <div>
              <h1 style={{ fontSize: 30 }}>{app.name}</h1>
              <p className="help">{categoryName(app.category)}</p>
            </div>
          </div>
          <div className="row">
            <StatusPill status={app.status} label={app.status === "pending" ? "In review" : app.status === "approved" ? "Live" : undefined} />
            <Link className="btn btn-sm" href={`/apps/${app.slug}`}>
              View page <ExternalIcon size={13} />
            </Link>
          </div>
        </div>
        {fresh && (
          <p className="note note-green">
            <span>
              <strong>App registered.</strong> Add your first products or services below. You can preview them while Findigo reviews your app.
            </span>
          </p>
        )}
        {app.status === "pending" && !fresh && (
          <p className="note">
            <span>Your app is in review. Listings go live as soon as it’s approved.</span>
          </p>
        )}
        {app.review_note && (
          <p className="note note-amber">
            <span>
              <strong>Note from Findigo:</strong> {app.review_note}
            </span>
          </p>
        )}
        <nav className="tabs" aria-label="Dashboard">
          {TABS.map(([k, label]) => (
            <Link key={k} href={`${base}?tab=${k}`} aria-current={tab === k ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>

        {tab === "listings" && <ListingsTab appId={app.id} mediaBase={mediaBase} />}
        {tab === "orders" && <OrdersTab appId={app.id} />}
        {tab === "insights" && <InsightsTab appId={app.id} />}
        {tab === "profile" && (
          <div className="grid" style={{ alignItems: "start" }}>
            <section className="card stack">
              <h2 style={{ fontSize: 19 }}>Profile</h2>
              <AppForm
                appId={app.id}
                initial={{ name: app.name, tagline: app.tagline, description: app.description, category: app.category, website: app.website ?? "", payout_wallet: app.payout_wallet ?? "" }}
              />
            </section>
            <section className="card stack">
              <h2 style={{ fontSize: 19 }}>Escrow payouts</h2>
              <PayoutUsdcSetup wallet={wallet} payout={app.payout_wallet ?? wallet} />
            </section>
            <section className="card stack">
              <h2 style={{ fontSize: 19 }}>Logo</h2>
              <AppLogo app={app} size={72} />
              <LogoUpload appId={app.id} />
              <p className="help">Square PNG, JPG or WebP, up to 3 MB.</p>
            </section>
          </div>
        )}
        {tab === "integration" && <IntegrationTab appId={app.id} url={app.webhook_url ?? ""} />}
      </main>
      <SiteFooter />
    </>
  );
}

async function ListingsTab({ appId, mediaBase }: { appId: string; mediaBase: string }) {
  const listings = await listingsOfApp(appId, true);
  return (
    <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
      <section className="card stack">
        <h2 style={{ fontSize: 19 }}>Add a product or service</h2>
        <ListingEditor appId={appId} mediaBase={mediaBase} />
      </section>
      {listings.map((l) => (
        <details key={l.id} className="card">
          <summary className="row" style={{ cursor: "pointer", justifyContent: "space-between" }}>
            <span>
              <strong>{l.title}</strong> <span className="help">· {xlm(l.price_xlm)} · {l.views} views</span>
            </span>
            <span className={`pill ${l.status === "active" ? "pill-green" : ""}`}>{l.status === "active" ? "Showing" : "Hidden"}</span>
          </summary>
          <div className="stack" style={{ paddingTop: 16 }}>
            <div className="row">
              <Link className="btn btn-sm" href={`/l/${l.id}`}>
                Preview
              </Link>
              <ListingStatusButtons appId={appId} listingId={l.id} status={l.status} />
            </div>
            <ListingEditor
              appId={appId}
              listingId={l.id}
              mediaBase={mediaBase}
              initial={{ title: l.title, kind: l.kind, category: l.category, summary: l.summary, description: l.description, price_xlm: String(l.price_xlm), image_paths: l.image_paths, escrow: l.escrow }}
            />
          </div>
        </details>
      ))}
    </div>
  );
}

async function OrdersTab({ appId }: { appId: string }) {
  const orders = await ordersOf({ appId });
  const people = await profilesOf(orders.map((o) => o.buyer_wallet));
  if (!orders.length) return <p className="card empty">No orders yet. They appear here as soon as a buyer pays.</p>;
  return (
    <div className="stack">
      {orders.map((o) => (
        <article key={o.id} className="card stack" style={{ "--gap": "10px" } as React.CSSProperties}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <strong>{o.listing?.title}</strong>
              <p className="help">
                {o.method === "escrow" ? `${usd(o.amount_usdc ?? 0)} USDC in escrow` : xlm(o.amount_xlm)} · {when(o.paid_at)} · buyer {people[o.buyer_wallet] ? <strong>{people[o.buyer_wallet].name} @{people[o.buyer_wallet].username}</strong> : null} <span className="mono">{shortAddress(o.buyer_wallet)}</span>
              </p>
            </div>
            <StatusPill
              status={o.status === "delivered" || o.escrow_status === "released" ? "succeeded" : "pending"}
              label={
                o.escrow_status === "released"
                  ? "Paid out to you"
                  : o.escrow_status === "disputed"
                    ? "In dispute"
                    : o.escrow_status === "resolved"
                      ? "Settled by Findigo"
                      : o.status === "delivered"
                        ? o.method === "escrow"
                          ? "Delivered, waiting for buyer"
                          : "Delivered"
                        : "Paid, to deliver"
              }
            />
          </div>
          {o.buyer_note && (
            <p className="note">
              <span>
                <strong>Buyer’s note:</strong> {o.buyer_note}
              </span>
            </p>
          )}
          <div className="row help">
            {o.tx_hash && (
              <a href={explorerTx(o.tx_hash)} target="_blank" rel="noopener noreferrer">
                Payment on Stellar <ExternalIcon size={13} />
              </a>
            )}
            <Link href={`/receipts/${o.id}`}>Receipt</Link>
            {o.webhook_status && <span>Webhook: {o.webhook_status}</span>}
          </div>
          {o.status === "paid" ? <DeliverForm appId={appId} orderId={o.id} /> : o.delivery_note ? <p className="help">You wrote: {o.delivery_note}</p> : null}
        </article>
      ))}
    </div>
  );
}

async function InsightsTab({ appId }: { appId: string }) {
  const [listings, orders, stats, { count: followers }] = await Promise.all([
    listingsOfApp(appId, true),
    ordersOf({ appId }, 1000),
    appStats([appId]),
    db().from("follows").select("wallet", { count: "exact", head: true }).eq("provider_id", appId),
  ]);
  const ratings = await listingRatings(listings.map((l) => l.id));
  const s = stats[appId];
  const revenue = orders.reduce((sum, o) => sum + o.amount_xlm, 0);
  const views = listings.reduce((sum, l) => sum + l.views, 0);
  const buyers = new Set(orders.map((o) => o.buyer_wallet)).size;
  const per = (id: string) => orders.filter((o) => o.listing_id === id);
  return (
    <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
      <div className="grid">
        {[
          ["Views", views.toLocaleString()],
          ["Purchases", s.purchases.toLocaleString()],
          ["Earned", xlm(revenue)],
          ["Buyers", buyers.toLocaleString()],
          ["Followers", (followers ?? 0).toLocaleString()],
          ["Rating", s.rating !== null ? `★ ${s.rating} (${s.reviews})` : "No reviews yet"],
        ].map(([k, v]) => (
          <div key={k} className="card">
            <p className="help">{k}</p>
            <p style={{ fontSize: 26, fontWeight: 700, fontFamily: "var(--font-head)" }}>{v}</p>
          </div>
        ))}
      </div>
      <p className="help">
        Views are page visits by people other than you. Purchases and earnings count paid orders, each recorded on Stellar. Conversion = purchases ÷ views.
      </p>
      <section className="card">
        <table className="data">
          <thead>
            <tr>
              <th>Listing</th>
              <th>Views</th>
              <th>Purchases</th>
              <th>Conversion</th>
              <th>Earned</th>
              <th>Rating</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => {
              const os = per(l.id);
              const r = ratings[l.id];
              return (
                <tr key={l.id}>
                  <td>{l.title}</td>
                  <td>{l.views}</td>
                  <td>{os.length}</td>
                  <td>{l.views ? `${Math.round((os.length / l.views) * 100)}%` : "—"}</td>
                  <td>{xlm(os.reduce((a, o) => a + o.amount_xlm, 0))}</td>
                  <td>{r ? <Stars rating={r.rating} count={r.count} /> : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

async function IntegrationTab({ appId, url }: { appId: string; url: string }) {
  const { data: s } = await db().from("provider_secrets").select("hint").eq("provider_id", appId).eq("name", "webhook").maybeSingle();
  return (
    <div className="grid" style={{ alignItems: "start" }}>
      <section className="card stack">
        <h2 style={{ fontSize: 19 }}>Get orders in your app</h2>
        <WebhookForm appId={appId} url={url} hint={s?.hint ?? null} />
      </section>
      <section className="card stack">
        <h2 style={{ fontSize: 19 }}>What you’ll receive</h2>
        <pre className="mono" style={{ background: "var(--indigo-night)", color: "#e6e4ff", padding: 14, borderRadius: 12, overflowX: "auto", margin: 0 }}>{`POST your-url
x-findigo-signature: <hmac sha256 of body>

{
  "type": "order.paid",
  "order": {
    "id": "…",
    "listingId": "…",
    "listingTitle": "…",
    "buyer": "G…",
    "amountXlm": 25,
    "note": "…",
    "txHash": "…",
    "paidAt": "…"
  }
}`}</pre>
        <p className="help">
          Check the payment yourself on Stellar with <code>txHash</code>: it’s a payment to your payout wallet with the memo “Findigo” + the first 8 characters of
          the order id. <Link href="/developers/docs">More in the docs</Link>.
        </p>
      </section>
    </div>
  );
}
