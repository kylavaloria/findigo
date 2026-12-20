"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buyListing, fundAction, payAction, refreshPayment, reviewOrder, setFollow } from "@/app/actions";
import { friendlyError } from "@/lib/errors";
import { isCavosAddress, signTx } from "@/lib/wallet";
import { AlertIcon, ArrowRight, CheckIcon, Spinner } from "./icons";

function Err({ msg }: { msg: string | null }) {
  return msg ? (
    <p className="note note-red" role="alert">
      <AlertIcon />
      <span>{msg}</span>
    </p>
  ) : null;
}

export function BuyForm({ listingId, kind }: { listingId: string; kind: "product" | "service" }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const r = await buyListing(listingId, note, crypto.randomUUID());
          if (r && !r.ok) throw new Error(r.error);
        } catch (err) {
          if ((err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw err;
          setError(friendlyError(err));
          setBusy(false);
        }
      }}
    >
      <div className="field">
        <label className="label" htmlFor="note">
          Note for the seller <span className="help">(optional)</span>
        </label>
        <textarea
          id="note"
          className="textarea"
          style={{ minHeight: 70 }}
          maxLength={500}
          placeholder={kind === "service" ? "Preferred date, details, how to reach you" : "Size, color, delivery details"}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <Err msg={error} />
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? <Spinner /> : null} {kind === "service" ? "Book now" : "Buy now"} {!busy && <ArrowRight />}
      </button>
    </form>
  );
}

export function PayButton({ orderId, wallet, xdr: initial }: { orderId: string; wallet: string; xdr: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const noFunds = /test XLM|isn’t on the test network|Not enough XLM/.test(error ?? "");

  async function pay() {
    setError(null);
    try {
      setBusy("Preparing…");
      let xdr = initial;
      // Always use a fresh payment: an old one may have expired while the page was open.
      const fresh = await refreshPayment(orderId);
      if (!fresh.ok) throw new Error(fresh.error);
      xdr = fresh.xdr;
      setBusy(isCavosAddress(wallet) ? "Approving…" : "Approve in your wallet…");
      const signed = await signTx(xdr!, wallet);
      if ("error" in signed) throw new Error(signed.error.kind === "declined" ? "You declined in your wallet. Nothing was paid." : signed.error.message);
      setBusy("Recording on Stellar…");
      const r = await payAction(orderId, signed.signedXdr);
      if (!r.ok) throw new Error(r.error);
      router.push(`/receipts/${orderId}?new=1`);
    } catch (e) {
      setError(friendlyError(e));
      setBusy(null);
    }
  }

  async function fund() {
    setBusy("Adding free test XLM…");
    const r = await fundAction();
    setBusy(null);
    if (!r.ok) setError(r.error);
    else void pay();
  }

  return (
    <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
      <Err msg={error} />
      {noFunds && (
        <button type="button" className="btn" onClick={fund} disabled={Boolean(busy)}>
          Add free test XLM and try again
        </button>
      )}
      <button type="button" className="btn btn-primary btn-block" onClick={pay} disabled={Boolean(busy)}>
        {busy ? <Spinner /> : null} {busy ?? "Pay now"}
      </button>
    </div>
  );
}

export function FollowButton({ appId, following, signedIn }: { appId: string; following: boolean; signedIn: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(following);
  const [busy, setBusy] = useState(false);
  if (!signedIn) return null;
  return (
    <button
      type="button"
      className={`btn btn-sm ${on ? "" : "btn-primary"}`}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await setFollow(appId, !on);
        setBusy(false);
        if (r.ok) {
          setOn(!on);
          router.refresh();
        }
      }}
    >
      {on ? (
        <>
          <CheckIcon size={15} /> Following
        </>
      ) : (
        "Follow"
      )}
    </button>
  );
}

export function FundButton() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
      <button
        type="button"
        className="btn btn-primary"
        style={{ alignSelf: "flex-start" }}
        disabled={state !== "idle"}
        onClick={async () => {
          setState("busy");
          setError(null);
          const r = await fundAction();
          if (r.ok) setState("done");
          else {
            setError(r.error);
            setState("idle");
          }
        }}
      >
        {state === "busy" ? <Spinner /> : state === "done" ? <CheckIcon /> : null}
        {state === "done" ? "Added 10,000 test XLM" : "Get free test XLM"}
      </button>
      <Err msg={error} />
    </div>
  );
}

export function ReviewForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="stack"
      style={{ "--gap": "8px" } as React.CSSProperties}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const r = await reviewOrder(orderId, rating, body);
        setBusy(false);
        if (!r.ok) setError(r.error);
        else router.refresh();
      }}
    >
      <div className="row" role="radiogroup" aria-label="Rating" style={{ "--gap": "2px" } as React.CSSProperties}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)}
            style={{ border: 0, background: "none", fontSize: 24, cursor: "pointer", color: n <= rating ? "#f5a524" : "#d5d3ea", padding: "0 2px" }}
          >
            ★
          </button>
        ))}
      </div>
      <textarea className="textarea" style={{ minHeight: 60 }} maxLength={600} placeholder="How was it? (optional)" value={body} onChange={(e) => setBody(e.target.value)} />
      <Err msg={error} />
      <button className="btn btn-sm" disabled={busy || !rating} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} Post review
      </button>
    </form>
  );
}
