import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppLogo } from "@/components/cards";
import { CollectionEditor, ModerateButtons, ReviewControls } from "@/components/dev";
import { ResolveButtons } from "@/components/escrow";
import { platformWallet } from "@/lib/escrow";
import { usd } from "@/lib/escrow-math";
import { O_COLS, type Order } from "@/lib/orders";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { isAdmin, requireWallet } from "@/lib/auth";
import { APP_COLS, listCollections, LISTING_COLS, type App, type Listing } from "@/lib/catalog";
import { categoryName } from "@/lib/categories";
import { shortAddress } from "@/lib/format";
import { xlm } from "@/lib/media";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const wallet = await requireWallet("/admin");
  if (!isAdmin(wallet)) notFound();
  const [{ data: apps }, { data: listings }, collections, { data: orders }, { count: reviews }, { count: follows }] = await Promise.all([
    db().from("providers").select(APP_COLS).order("created_at", { ascending: false }),
    db().from("listings").select(`${LISTING_COLS}, app:providers(name)`).neq("status", "removed").order("created_at", { ascending: false }).limit(200),
    listCollections(true),
    db().from("orders").select("amount_xlm, buyer_wallet, status").in("status", ["paid", "delivered"]).limit(10000),
    db().from("reviews").select("id", { count: "exact", head: true }),
    db().from("follows").select("wallet", { count: "exact", head: true }),
  ]);
  const all = (apps ?? []) as App[];
  const order = { pending: 0, approved: 1, suspended: 2, rejected: 3 } as const;
  all.sort((a, b) => order[a.status] - order[b.status]);
  const ls = (listings ?? []) as unknown as (Listing & { app: { name: string } | null })[];
  const paid = orders ?? [];
  const { data: disputedRows } = await db()
    .from("orders")
    .select(`${O_COLS}, listing:listings(title), app:providers(name)`)
    .eq("escrow_status", "disputed")
    .order("created_at", { ascending: false });
  const disputes = (disputedRows ?? []) as unknown as (Order & { listing: { title: string } | null; app: { name: string } | null })[];
  const platform = platformWallet();
  const activeListings = ls.filter((l) => l.status === "active").map((l) => ({ id: l.id, title: l.title, app: l.app?.name ?? "" }));

  return (
    <>
      <SiteHeader current="admin" />
      <main className="wrap stack" style={{ padding: "34px 20px 60px", "--gap": "24px" } as React.CSSProperties}>
        <h1 style={{ fontSize: 34 }}>Admin</h1>
        <div className="grid">
          {[
            ["Live apps", all.filter((a) => a.status === "approved").length],
            ["Waiting for review", all.filter((a) => a.status === "pending").length],
            ["Active listings", activeListings.length],
            ["Purchases on Stellar", paid.length],
            ["Volume", xlm(paid.reduce((s, o) => s + Number(o.amount_xlm), 0))],
            ["Buyers", new Set(paid.map((o) => o.buyer_wallet)).size],
            ["Reviews", reviews ?? 0],
            ["Follows", follows ?? 0],
          ].map(([k, v]) => (
            <div key={String(k)} className="card">
              <p className="help">{k}</p>
              <p style={{ fontSize: 26, fontWeight: 700, fontFamily: "var(--font-head)" }}>{v}</p>
            </div>
          ))}
        </div>

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Escrow disputes</h2>
          {platform !== wallet && <p className="help">Disputes are settled by the platform wallet <span className="mono">{platform ? shortAddress(platform) : "(not set)"}</span>. Sign in with it to settle.</p>}
          {disputes.length === 0 ? (
            <p className="muted">No open disputes.</p>
          ) : (
            disputes.map((d) => (
              <div key={d.id} className="stack" style={{ borderTop: "1px solid var(--line-2)", paddingTop: 12, "--gap": "6px" } as React.CSSProperties}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <Link href={`/receipts/${d.id}`} style={{ fontWeight: 700 }}>
                    {d.listing?.title}
                  </Link>
                  <span>{usd(Number(d.amount_usdc ?? 0))} USDC</span>
                </div>
                <p className="help">
                  {d.app?.name} · buyer <span className="mono">{shortAddress(d.buyer_wallet)}</span>
                  {d.buyer_note ? ` · note: ${d.buyer_note}` : ""}
                  {d.delivery_note ? ` · seller said: ${d.delivery_note}` : ""}
                </p>
                {platform === wallet && <ResolveButtons orderId={d.id} wallet={wallet} />}
              </div>
            ))
          )}
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Apps</h2>
          {all.length === 0 && <p className="muted">No apps yet.</p>}
          {all.map((a) => (
            <div key={a.id} className="row" style={{ alignItems: "flex-start", borderTop: "1px solid var(--line-2)", paddingTop: 14 }}>
              <AppLogo app={a} size={40} />
              <div className="stack" style={{ "--gap": "4px", flex: "1 1 260px" } as React.CSSProperties}>
                <div className="row">
                  <Link href={`/apps/${a.slug}`} style={{ fontWeight: 700 }}>
                    {a.name}
                  </Link>
                  <StatusPill status={a.status} />
                </div>
                <p className="help">
                  {categoryName(a.category)} · owner <span className="mono">{a.owner_wallet ? shortAddress(a.owner_wallet) : "—"}</span> · pays to{" "}
                  <span className="mono">{a.payout_wallet ? shortAddress(a.payout_wallet) : "—"}</span>
                </p>
                <p className="muted" style={{ fontSize: 14.5 }}>
                  {a.tagline || a.description.slice(0, 140)}
                </p>
                <Link className="help" href={`/developers/apps/${a.id}`}>
                  Open dashboard
                </Link>
              </div>
              <div style={{ flex: "1 1 280px" }}>
                <ReviewControls appId={a.id} status={a.status} />
              </div>
            </div>
          ))}
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Listings</h2>
          {ls.length === 0 ? (
            <p className="muted">No listings yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>Listing</th>
                    <th>App</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {ls.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <Link href={`/l/${l.id}`}>{l.title}</Link>
                      </td>
                      <td>{l.app?.name}</td>
                      <td>{xlm(l.price_xlm)}</td>
                      <td>{l.status === "active" ? "Showing" : "Hidden"}</td>
                      <td>
                        <ModerateButtons listingId={l.id} status={l.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="stack">
          <h2 style={{ fontSize: 20 }}>Collections on the home page</h2>
          {collections.map((c) => (
            <details key={c.id} className="card">
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>
                {c.title} <span className="help">· {c.listing_ids.length} listings{c.published ? "" : " · hidden"}</span>
              </summary>
              <div style={{ paddingTop: 14 }}>
                <CollectionEditor collection={c} listings={activeListings} />
              </div>
            </details>
          ))}
          <div className="card stack">
            <h3 style={{ fontSize: 17 }}>New collection</h3>
            <CollectionEditor listings={activeListings} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
