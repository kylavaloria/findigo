"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin, requireWallet } from "@/lib/auth";
import { buildUsdcTrustline, prepareEscrowStep, submitEscrowStep, submitTrustline, usdcStatus, type EscrowStep, type UsdcStatus } from "@/lib/escrow";
import { getOrder, payOrder, preparePayment, startOrder } from "@/lib/orders";
import { friendbot } from "@/lib/stellar";
import { db } from "@/lib/supabase";

type R = { ok: true } | { ok: false; error: string };

async function wallet(next: string): Promise<string> {
  return requireWallet(next);
}

export async function buyListing(listingId: string, note: string, key: string): Promise<{ ok: false; error: string }> {
  const w = await wallet(`/l/${listingId}`);
  const r = await startOrder({ wallet: w, listingId, note: String(note ?? ""), idempotencyKey: key });
  if (!r.ok) return r;
  redirect(`/checkout/${r.order.id}`);
}

/** A fresh payment for an unpaid order (the previous one can expire). */
export async function refreshPayment(orderId: string): Promise<{ ok: true; xdr: string } | { ok: false; error: string }> {
  const w = await wallet(`/checkout/${orderId}`);
  const o = await getOrder(orderId);
  if (!o || o.buyer_wallet !== w) return { ok: false, error: "Order not found." };
  if (o.status !== "awaiting_payment") return { ok: false, error: "This order is already paid." };
  const r = await preparePayment(o);
  return r.ok ? { ok: true, xdr: r.order.pay_xdr! } : r;
}

export async function payAction(orderId: string, signedXdr: string): Promise<R> {
  const w = await wallet(`/checkout/${orderId}`);
  const r = await payOrder(orderId, w, signedXdr);
  if (!r.ok) return r;
  revalidatePath("/me");
  return { ok: true };
}

export async function fundAction(): Promise<R> {
  const w = await wallet("/start");
  try {
    await friendbot(w);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn’t add test XLM." };
  }
}

export async function setFollow(appId: string, on: boolean): Promise<R> {
  const w = await wallet("/");
  if (!/^[0-9a-f-]{36}$/i.test(appId)) return { ok: false, error: "Not found." };
  if (on) await db().from("follows").upsert({ wallet: w, provider_id: appId });
  else await db().from("follows").delete().eq("wallet", w).eq("provider_id", appId);
  revalidatePath("/me");
  return { ok: true };
}

/** Only someone who paid on Stellar can review, once per order. */
export async function reviewOrder(orderId: string, rating: number, body: string): Promise<R> {
  const w = await wallet("/me");
  const o = await getOrder(orderId);
  if (!o || o.buyer_wallet !== w || (o.status !== "paid" && o.status !== "delivered")) return { ok: false, error: "You can review things you’ve bought." };
  const r = Math.round(Number(rating));
  if (!(r >= 1 && r <= 5)) return { ok: false, error: "Pick 1 to 5 stars." };
  const { error } = await db()
    .from("reviews")
    .insert({ order_id: o.id, listing_id: o.listing_id, provider_id: o.provider_id, buyer_wallet: w, rating: r, body: String(body ?? "").trim().slice(0, 600) });
  if (error) return { ok: false, error: error.code === "23505" ? "You already reviewed this." : "Couldn’t save your review." };
  revalidatePath("/me");
  return { ok: true };
}

// ---------- escrow (services) ----------

export async function walletUsdc(): Promise<{ ok: true; status: UsdcStatus } | { ok: false; error: string }> {
  const w = await wallet("/me");
  return { ok: true, status: await usdcStatus(w) };
}

export async function usdcTrustlineXdr(): Promise<{ ok: true; xdr: string } | { ok: false; error: string }> {
  const w = await wallet("/me");
  const s = await usdcStatus(w);
  if (!s.exists) return { ok: false, error: "Add free test XLM first." };
  if (s.trustline) return { ok: false, error: "USDC is already set up." };
  if (s.xlm < 1.6) return { ok: false, error: "You need a little XLM first (about 2 XLM). Add free test XLM." };
  return { ok: true, xdr: await buildUsdcTrustline(w) };
}

export async function submitUsdcTrustline(signedXdr: string): Promise<R> {
  const w = await wallet("/me");
  return submitTrustline(w, String(signedXdr ?? ""));
}

export async function escrowPrepare(orderId: string, step: EscrowStep, refundBuyer = false): Promise<{ ok: true; xdr: string } | { ok: false; error: string }> {
  const w = await wallet(`/checkout/${orderId}`);
  const o = await getOrder(orderId);
  if (!o) return { ok: false, error: "Order not found." };
  if (step === "resolve" && !isAdmin(w)) return { ok: false, error: "Only Findigo can settle disputes." };
  return prepareEscrowStep(o, step, w, { refundBuyer });
}

export async function escrowSubmit(orderId: string, step: EscrowStep, signedXdr: string): Promise<R> {
  const w = await wallet(`/checkout/${orderId}`);
  const o = await getOrder(orderId);
  if (!o) return { ok: false, error: "Order not found." };
  const r = await submitEscrowStep(o, step, w, String(signedXdr ?? ""));
  if (!r.ok) return r;
  revalidatePath("/me");
  revalidatePath(`/receipts/${orderId}`);
  revalidatePath("/admin");
  return { ok: true };
}
