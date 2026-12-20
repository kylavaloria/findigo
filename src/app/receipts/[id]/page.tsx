import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppLogo } from "@/components/cards";
import { CheckIcon, ExternalIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { EscrowBuyerActions } from "@/components/escrow";
import { currentWallet } from "@/lib/auth";
import { getApp, getListing } from "@/lib/catalog";
import { usd } from "@/lib/escrow-math";
import { shortAddress } from "@/lib/format";
import { xlm } from "@/lib/media";
import { getOrder, orderMemo } from "@/lib/orders";
import { explorerTx, paymentStatus } from "@/lib/stellar";

export const metadata: Metadata = { title: "Receipt" };

const ESCROW_STEP_LABEL: Record<string, string> = {
  deploy: "Escrow created",
  fund: "Paid into escrow",
  approve: "Buyer approved",
  release: "Released to the seller",
  dispute: "Problem reported",
  resolve: "Dispute settled by Findigo",
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }) : "—";

/** Public receipt: anyone with the link can check the purchase against Stellar. */
export default async function ReceiptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params;
  const { new: fresh } = await searchParams;
  const order = await getOrder(id);
  if (!order || order.status === "awaiting_payment" || order.status === "cancelled" || !order.tx_hash) notFound();
  const [listing, app, chain, viewer] = await Promise.all([getListing(order.listing_id), getApp(order.provider_id), paymentStatus(order.tx_hash), currentWallet()]);
  if (!listing || !app) notFound();

  return (
    <>
      <SiteHeader />
      <main className="wrap" style={{ padding: "36px 20px 60px", maxWidth: 640 }}>
        <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
          {fresh && order.method !== "escrow" && (
            <p className="note note-green">
              <CheckIcon color="#148A5B" />
              <span>
                <strong>Paid.</strong> {app.name} has your order. You’ll see updates in <Link href="/me">My Profile</Link>.
              </span>
            </p>
          )}
          {fresh && order.method === "escrow" && (
            <p className="note note-green">
              <CheckIcon color="#148A5B" />
              <span>
                <strong>Paid into escrow.</strong> {app.name} has your order. When it’s done, release the payment below or from <Link href="/me">My Profile</Link>.
              </span>
            </p>
          )}
          <section className="card stack" style={{ "--gap": "16px" } as React.CSSProperties}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h1 style={{ fontSize: 26 }}>Receipt</h1>
              <StatusPill
                status={order.status === "delivered" || order.escrow_status === "released" ? "succeeded" : "pending"}
                label={
                  order.escrow_status === "released"
                    ? "Released to the seller"
                    : order.escrow_status === "disputed"
                      ? "In dispute"
                      : order.escrow_status === "resolved"
                        ? "Dispute settled"
                        : order.status === "delivered"
                          ? "Delivered"
                          : order.method === "escrow"
                            ? "Paid into escrow"
                            : "Paid, waiting for delivery"
                }
              />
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
                ...(order.method === "escrow" ? [["Held in escrow", `${usd(order.amount_usdc ?? 0)} USDC (${xlm(order.amount_xlm)})`]] : [["Amount", xlm(order.amount_xlm)]]),
                ["Paid on", when(order.paid_at)],
                ["Buyer", shortAddress(order.buyer_wallet)],
                ["Seller wallet", shortAddress(order.payout_wallet)],
                ...(order.method === "escrow" ? [] : [["Payment note", orderMemo(order.id)]]),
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
            {order.method === "escrow" && order.escrow_id && (
              <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                <p className="help">
                  Escrow contract (Trustless Work):{" "}
                  <a className="mono" href={`https://stellar.expert/explorer/testnet/contract/${order.escrow_id}`} target="_blank" rel="noopener noreferrer">
                    {shortAddress(order.escrow_id)} <ExternalIcon size={12} />
                  </a>
                </p>
                {order.escrow_txs.length > 0 && (
                  <ul className="help" style={{ margin: 0, paddingLeft: 18 }}>
                    {order.escrow_txs.map((t) => (
                      <li key={t.hash}>
                        {ESCROW_STEP_LABEL[t.step] ?? t.step} ·{" "}
                        <a href={explorerTx(t.hash)} target="_blank" rel="noopener noreferrer">
                          {when(t.at)} <ExternalIcon size={11} />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {viewer === order.buyer_wallet && order.escrow_status === "funded" && <EscrowBuyerActions orderId={order.id} wallet={viewer} appName={app.name} />}
                {order.escrow_status === "disputed" && <p className="note note-amber"><span>The payment is frozen in escrow while Findigo reviews the problem.</span></p>}
              </div>
            )}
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
