import "server-only";
import { createHmac } from "node:crypto";
import { TransactionBuilder } from "@stellar/stellar-sdk";
import { getApp, getListing } from "./catalog";
import { networkPassphrase } from "./env";
import { decrypt } from "./secrets";
import { escrowEnabled, usdcFor } from "./escrow-math";
import { buildPayment, submitSigned, xlmPrice } from "./stellar";
import { db, dbError } from "./supabase";

/**
 * Orders: the buyer pays the app's payout wallet directly in XLM. Findigo
 * builds the payment, the buyer approves it in their own wallet, and Findigo
 * only submits the exact transaction it built (same hash), so the receipt
 * always matches what was bought.
 */

export type OrderStatus = "awaiting_payment" | "paid" | "delivered" | "cancelled";

export type Order = {
  id: string;
  listing_id: string;
  provider_id: string;
  buyer_wallet: string;
  payout_wallet: string;
  amount_xlm: number;
  buyer_note: string | null;
  status: OrderStatus;
  pay_xdr: string | null;
  pay_hash: string | null;
  tx_hash: string | null;
  delivery_note: string | null;
  webhook_status: string | null;
  created_at: string;
  paid_at: string | null;
  delivered_at: string | null;
  method: "direct" | "escrow";
  amount_usdc: number | null;
  usd_per_xlm: number | null;
  escrow_id: string | null;
  escrow_status: EscrowStatus | null;
  escrow_step: string | null;
  escrow_txs: { step: string; hash: string; at: string }[];
};

export type EscrowStatus = "created" | "funded" | "released" | "disputed" | "resolved";

export const O_COLS =
  "id, listing_id, provider_id, buyer_wallet, payout_wallet, amount_xlm, buyer_note, status, pay_xdr, pay_hash, tx_hash, delivery_note, webhook_status, created_at, paid_at, delivered_at, method, amount_usdc, usd_per_xlm, escrow_id, escrow_status, escrow_step, escrow_txs";

type Fail = { ok: false; error: string };

export const n = (o: Order): Order => ({
  ...o,
  amount_xlm: Number(o.amount_xlm),
  amount_usdc: o.amount_usdc === null || o.amount_usdc === undefined ? null : Number(o.amount_usdc),
  usd_per_xlm: o.usd_per_xlm === null || o.usd_per_xlm === undefined ? null : Number(o.usd_per_xlm),
  escrow_txs: o.escrow_txs ?? [],
});

/** Memo on the payment, so the app can match it in any wallet or explorer. */
export const orderMemo = (orderId: string) => `Findigo ${orderId.slice(0, 8)}`;

export async function startOrder(a: { wallet: string; listingId: string; note: string; idempotencyKey: string }): Promise<{ ok: true; order: Order } | Fail> {
  if (!/^[0-9a-zA-Z-]{8,80}$/.test(a.idempotencyKey)) return { ok: false, error: "Refresh and try again." };
  const { data: existing } = await db().from("orders").select(O_COLS).eq("idempotency_key", a.idempotencyKey).maybeSingle();
  if (existing) return existing.buyer_wallet === a.wallet ? { ok: true, order: n(existing as Order) } : { ok: false, error: "Refresh and try again." };

  const listing = await getListing(a.listingId);
  if (!listing || listing.status !== "active" || listing.app.status !== "approved") return { ok: false, error: "This listing isn’t available." };
  const app = await getApp(listing.provider_id);
  if (!app?.payout_wallet) return { ok: false, error: "This app hasn’t set up payments yet." };
  if (app.payout_wallet === a.wallet) return { ok: false, error: "You can’t buy from your own app." };

  // Escrow services: the USDC amount is fixed now, from the XLM price and Reflector's XLM/USD.
  let escrow: { method: "escrow"; amount_usdc: number; usd_per_xlm: number } | null = null;
  if (listing.escrow) {
    if (!escrowEnabled()) return { ok: false, error: "Escrow payments aren’t available right now." };
    const price = await xlmPrice();
    if (!price) return { ok: false, error: "Couldn’t get today’s XLM price. Try again in a minute." };
    escrow = { method: "escrow", amount_usdc: usdcFor(listing.price_xlm, price.usd), usd_per_xlm: price.usd };
  }

  const { data: created, error } = await db()
    .from("orders")
    .insert({
      ...(escrow ?? {}),
      listing_id: listing.id,
      provider_id: app.id,
      buyer_wallet: a.wallet,
      payout_wallet: app.payout_wallet,
      amount_xlm: listing.price_xlm,
      buyer_note: a.note.trim().slice(0, 500) || null,
      idempotency_key: a.idempotencyKey,
    })
    .select(O_COLS)
    .single();
  if (error) throw dbError(error);
  const order = n(created as Order);
  return escrow ? { ok: true, order } : preparePayment(order);
}

/** (Re)build the payment for an unpaid order: a fresh one if the old one expired. */
export async function preparePayment(order: Order): Promise<{ ok: true; order: Order } | Fail> {
  try {
    const xdrStr = await buildPayment({ from: order.buyer_wallet, to: order.payout_wallet, amount: order.amount_xlm, memo: orderMemo(order.id) });
    const hash = Buffer.from(TransactionBuilder.fromXDR(xdrStr, networkPassphrase).hash()).toString("hex");
    const { data, error } = await db().from("orders").update({ pay_xdr: xdrStr, pay_hash: hash }).eq("id", order.id).select(O_COLS).single();
    if (error) throw dbError(error);
    return { ok: true, order: n(data as Order) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/Not Found|404/i.test(msg)) return { ok: false, error: "Your wallet isn’t on the test network yet. Add free test XLM first." };
    console.error("preparePayment failed", e);
    return { ok: false, error: "Couldn’t prepare the payment. Try again." };
  }
}

export async function getOrder(id: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("orders").select(O_COLS).eq("id", id).maybeSingle();
  return data ? n(data as Order) : null;
}

/** The buyer approved the payment: check it's the exact transaction we built, send it, mark paid. */
export async function payOrder(orderId: string, wallet: string, signedXdr: string): Promise<{ ok: true; order: Order } | Fail> {
  const order = await getOrder(orderId);
  if (!order || order.buyer_wallet !== wallet) return { ok: false, error: "Order not found." };
  if (order.status !== "awaiting_payment") return { ok: true, order };
  let hash: string;
  try {
    hash = Buffer.from(TransactionBuilder.fromXDR(signedXdr, networkPassphrase).hash()).toString("hex");
  } catch {
    return { ok: false, error: "That signed payment looks wrong." };
  }
  if (hash !== order.pay_hash) return { ok: false, error: "That isn’t the payment for this order. Try again." };
  let txHash: string;
  try {
    txHash = (await submitSigned(signedXdr)).hash;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return { ok: false, error: /tx_bad_seq|tx_too_late/.test(msg) ? "The payment expired. Press Pay again." : /underfunded/.test(msg) ? "Not enough XLM in your wallet." : "Stellar didn’t accept the payment." };
  }
  const { data, error } = await db()
    .from("orders")
    .update({ status: "paid", tx_hash: txHash, paid_at: new Date().toISOString(), pay_xdr: null })
    .eq("id", order.id)
    .eq("status", "awaiting_payment")
    .select(O_COLS)
    .single();
  if (error) throw dbError(error);
  const paid = n(data as Order);
  await notifyApp(paid);
  return { ok: true, order: paid };
}

/** Tell the app about a paid order (if it set a webhook), signed so it can trust it came from Findigo. */
export async function notifyApp(order: Order): Promise<void> {
  const app = await getApp(order.provider_id);
  if (!app?.webhook_url) return;
  const { data: s } = await db().from("provider_secrets").select("value_enc").eq("provider_id", app.id).eq("name", "webhook").maybeSingle();
  const listing = await getListing(order.listing_id);
  const body = JSON.stringify({
    type: "order.paid",
    order: { id: order.id, listingId: order.listing_id, listingTitle: listing?.title, buyer: order.buyer_wallet, amountXlm: order.amount_xlm, note: order.buyer_note, txHash: order.tx_hash, paidAt: order.paid_at, ...(order.method === "escrow" ? { escrow: { contractId: order.escrow_id, amountUsdc: order.amount_usdc, status: order.escrow_status } } : {}) },
  });
  let status = "sent";
  try {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (s) headers["x-findigo-signature"] = createHmac("sha256", decrypt(s.value_enc)).update(body).digest("hex");
    const res = await fetch(app.webhook_url, { method: "POST", headers, body, signal: AbortSignal.timeout(8000) });
    status = res.ok ? "delivered" : `failed (${res.status})`;
  } catch {
    status = "failed (unreachable)";
  }
  await db().from("orders").update({ webhook_status: status }).eq("id", order.id);
}

export async function markDelivered(orderId: string, appId: string, note: string): Promise<{ ok: true } | Fail> {
  const { data } = await db()
    .from("orders")
    .update({ status: "delivered", delivered_at: new Date().toISOString(), delivery_note: note.trim().slice(0, 1000) || null })
    .eq("id", orderId)
    .eq("provider_id", appId)
    .eq("status", "paid")
    .select("id");
  return data?.length ? { ok: true } : { ok: false, error: "Only paid orders can be marked delivered." };
}

export type OrderRow = Order & { listing: { title: string; image_paths: string[] } | null; app: { name: string; slug: string } | null };

export async function ordersOf(f: { buyer?: string; appId?: string }, limit = 100): Promise<OrderRow[]> {
  let q = db()
    .from("orders")
    .select(`${O_COLS}, listing:listings(title, image_paths), app:providers(name, slug)`)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (f.buyer) q = q.eq("buyer_wallet", f.buyer).neq("status", "awaiting_payment");
  if (f.appId) q = q.eq("provider_id", f.appId).neq("status", "awaiting_payment");
  const { data, error } = await q;
  if (error) throw dbError(error);
  return (data ?? []).map((r) => n(r as unknown as Order) as OrderRow);
}
