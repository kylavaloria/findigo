import type { Metadata } from "next";
import Link from "next/link";
import { ReviewForm } from "@/components/buyer";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { requireWallet } from "@/lib/auth";
import { mediaUrl, xlm } from "@/lib/media";
import { ordersOf } from "@/lib/orders";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "My purchases" };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" }) : "");

export default async function PurchasesPage() {
  const wallet = await requireWallet("/me/purchases");
  const orders = await ordersOf({ buyer: wallet });
  const { data: reviewed } = await db().from("reviews").select("order_id").eq("buyer_wallet", wallet);
  const done = new Set((reviewed ?? []).map((r) => r.order_id));
  return (
    <>
      <SiteHeader current="purchases" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", maxWidth: 860, "--gap": "20px" } as React.CSSProperties}>
        <h1 style={{ fontSize: 34 }}>My purchases</h1>
        <p className="muted" style={{ marginTop: -8 }}>
          Everything you bought on Findigo, from every app, each with a receipt recorded on Stellar.
        </p>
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
                      {o.app?.name} · {when(o.paid_at)} · {xlm(o.amount_xlm)}
                    </p>
                  </div>
                  <StatusPill status={o.status === "delivered" ? "succeeded" : "pending"} label={o.status === "delivered" ? "Delivered" : "Paid"} />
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
      </main>
      <SiteFooter />
    </>
  );
}
