import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PayButton } from "@/components/buyer";
import { EscrowCheckout } from "@/components/escrow";
import { usd } from "@/lib/escrow-math";
import { AppLogo } from "@/components/cards";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { requireWallet } from "@/lib/auth";
import { getApp, getListing } from "@/lib/catalog";
import { shortAddress } from "@/lib/format";
import { xlm } from "@/lib/media";
import { getOrder, orderMemo } from "@/lib/orders";
import { xlmPrice } from "@/lib/stellar";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wallet = await requireWallet(`/checkout/${id}`);
  const order = await getOrder(id);
  if (!order || order.buyer_wallet !== wallet) notFound();
  if (order.status !== "awaiting_payment") redirect(`/receipts/${order.id}`);
  const [listing, app, price] = await Promise.all([getListing(order.listing_id), getApp(order.provider_id), xlmPrice()]);
  if (!listing || !app) notFound();

  return (
    <>
      <SiteHeader />
      <main className="wrap" style={{ padding: "36px 20px 60px", maxWidth: 620 }}>
        <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
          <Link href={`/l/${listing.id}`}>← Back to the listing</Link>
          <h1 style={{ fontSize: 32 }}>Checkout</h1>
          <section className="card stack">
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <AppLogo app={app} />
              <div>
                <strong>{listing.title}</strong>
                <p className="help">from {app.name}</p>
              </div>
            </div>
            <dl className="stack" style={{ "--gap": "8px", margin: 0 } as React.CSSProperties}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <dt className="muted">Price</dt>
                <dd style={{ margin: 0, fontWeight: 700 }}>{xlm(order.amount_xlm)}</dd>
              </div>
              {price && (
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <dt className="muted">About</dt>
                  <dd style={{ margin: 0 }}>
                    ${(order.amount_xlm * price.usd).toFixed(2)}
                    {price.php ? ` · ₱${(order.amount_xlm * price.php).toFixed(2)}` : ""}
                  </dd>
                </div>
              )}
              <div className="row" style={{ justifyContent: "space-between" }}>
                <dt className="muted">Paid to</dt>
                <dd className="mono" style={{ margin: 0 }}>
                  {app.name} · {shortAddress(order.payout_wallet)}
                </dd>
              </div>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <dt className="muted">Network fee</dt>
                <dd style={{ margin: 0 }}>0.0001 XLM</dd>
              </div>
              {order.buyer_note && (
                <div>
                  <dt className="muted">Your note</dt>
                  <dd style={{ margin: 0 }}>{order.buyer_note}</dd>
                </div>
              )}
            </dl>
            {order.method === "escrow" ? (
              <>
                <div className="note note-green">
                  <span>
                    <strong>Held in escrow: {usd(order.amount_usdc ?? 0)} USDC.</strong> That’s {xlm(order.amount_xlm)} at Reflector’s price when you checked out
                    {order.usd_per_xlm ? ` ($${order.usd_per_xlm.toFixed(4)} per XLM)` : ""}. The money sits in a Trustless Work escrow contract on Stellar. {app.name} gets it when you
                    confirm; if there’s a problem, Findigo decides.
                  </span>
                </div>
                <EscrowCheckout orderId={order.id} wallet={wallet} amountUsdc={order.amount_usdc ?? 0} hasEscrow={Boolean(order.escrow_id)} />
              </>
            ) : (
              <>
                <PayButton orderId={order.id} wallet={wallet} xdr={order.pay_xdr} />
                <p className="help">
                  Your wallet will show a payment of {xlm(order.amount_xlm)} to {shortAddress(order.payout_wallet)} with the note “{orderMemo(order.id)}”. Check it matches before you
                  approve.
                </p>
              </>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
