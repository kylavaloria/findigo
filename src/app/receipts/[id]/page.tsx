import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppLogo } from "@/components/cards";
import { CheckIcon, ExternalIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { getApp, getListing } from "@/lib/catalog";
import { shortAddress } from "@/lib/format";
import { xlm } from "@/lib/media";
import { getOrder, orderMemo } from "@/lib/orders";
import { explorerTx, paymentStatus } from "@/lib/stellar";

export const metadata: Metadata = { title: "Receipt" };

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }) : "—";

/** Public receipt: anyone with the link can check the purchase against Stellar. */
export default async function ReceiptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params;
  const { new: fresh } = await searchParams;
  const order = await getOrder(id);
  if (!order || order.status === "awaiting_payment" || order.status === "cancelled" || !order.tx_hash) notFound();
  const [listing, app, chain] = await Promise.all([getListing(order.listing_id), getApp(order.provider_id), paymentStatus(order.tx_hash)]);
  if (!listing || !app) notFound();

  return (
    <>
      <SiteHeader current="purchases" />
      <main className="wrap" style={{ padding: "36px 20px 60px", maxWidth: 640 }}>
        <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
          {fresh && (
            <p className="note note-green">
              <CheckIcon color="#148A5B" />
              <span>
                <strong>Paid.</strong> {app.name} has your order. You’ll see updates in <Link href="/me/purchases">My purchases</Link>.
              </span>
            </p>
          )}
          <section className="card stack" style={{ "--gap": "16px" } as React.CSSProperties}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h1 style={{ fontSize: 26 }}>Receipt</h1>
              <StatusPill status={order.status === "delivered" ? "succeeded" : "pending"} label={order.status === "delivered" ? "Delivered" : "Paid, waiting for delivery"} />
            </div>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <AppLogo app={app} />
              <div>
                <Link href={`/l/${listing.id}`} style={{ fontWeight: 700 }}>
                  {listing.title}
                </Link>
                <p className="help">
                  from <Link href={`/apps/${app.slug}`}>{app.name}</Link>
                </p>
              </div>
            </div>
            <dl className="stack" style={{ "--gap": "10px", margin: 0 } as React.CSSProperties}>
              {[
                ["Amount", xlm(order.amount_xlm)],
                ["Paid on", when(order.paid_at)],
                ["Buyer", shortAddress(order.buyer_wallet)],
                ["Seller wallet", shortAddress(order.payout_wallet)],
                ["Payment note", orderMemo(order.id)],
                ["Order", order.id],
              ].map(([k, v]) => (
                <div key={k} className="row" style={{ justifyContent: "space-between" }}>
                  <dt className="muted">{k}</dt>
                  <dd className={k === "Order" || k.includes("wallet") || k === "Buyer" ? "mono" : ""} style={{ margin: 0 }}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
            <div className={`note ${chain === "succeeded" ? "note-green" : "note-amber"}`}>
              {chain === "succeeded" ? <CheckIcon color="#148A5B" /> : null}
              <span>
                {chain === "succeeded" ? "Checked just now: this payment is recorded on Stellar." : "Couldn’t confirm this payment on Stellar right now. Try again in a minute."}{" "}
                <a href={explorerTx(order.tx_hash)} target="_blank" rel="noopener noreferrer">
                  View the transaction <ExternalIcon size={13} />
                </a>
              </span>
            </div>
            {order.delivery_note && (
              <div>
                <p className="label">Message from {app.name}</p>
                <p style={{ whiteSpace: "pre-line" }}>{order.delivery_note}</p>
              </div>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
