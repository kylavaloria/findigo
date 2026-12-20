"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { escrowPrepare, escrowSubmit, fundAction, submitUsdcTrustline, usdcTrustlineXdr, walletUsdc } from "@/app/actions";
import { getCavos } from "@/lib/cavos-store";
import { friendlyError } from "@/lib/errors";
import { USDC, usd } from "@/lib/escrow-math";
import { signTx } from "@/lib/wallet";
import { AlertIcon, CheckIcon, ExternalIcon, Spinner } from "./icons";

type Step = "deploy" | "fund" | "approve" | "release" | "dispute" | "resolve";
type UsdcStatus = { exists: boolean; xlm: number; trustline: boolean; usdc: number };

function Err({ msg }: { msg: string | null }) {
  return msg ? (
    <p className="note note-red" role="alert">
      <AlertIcon />
      <span>{msg}</span>
    </p>
  ) : null;
}

/** Ask the escrow service for a step, approve it in the wallet, send it. */
async function runStep(orderId: string, step: Step, wallet: string, refundBuyer = false): Promise<void> {
  const p = await escrowPrepare(orderId, step, refundBuyer);
  if (!p.ok) throw new Error(p.error);
  const signed = await signTx(p.xdr, wallet);
  if ("error" in signed) throw new Error(signed.error.kind === "declined" ? "You declined in your wallet. Nothing changed." : signed.error.message);
  const r = await escrowSubmit(orderId, step, signed.signedXdr);
  if (!r.ok) throw new Error(r.error);
}

async function setUpUsdc(wallet: string): Promise<void> {
  const c = getCavos();
  if (c?.wallet && c.wallet.address === wallet) {
    // Google/email wallets: Findigo's wallet partner covers the setup.
    if (c.wallet.status === "undeployed") await c.wallet.create();
    await c.wallet.addTrustline({ code: USDC.code, issuer: USDC.issuer });
    return;
  }
  const p = await usdcTrustlineXdr();
  if (!p.ok) throw new Error(p.error);
  const signed = await signTx(p.xdr, wallet);
  if ("error" in signed) throw new Error(signed.error.kind === "declined" ? "You declined in your wallet." : signed.error.message);
  const r = await submitUsdcTrustline(signed.signedXdr);
  if (!r.ok) throw new Error(r.error);
}

function useUsdc() {
  const [s, setS] = useState<UsdcStatus | null>(null);
  const load = useCallback(async () => {
    const r = await walletUsdc();
    if (r.ok) setS(r.status);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  return { s, load };
}

/** Checkout for escrow services: get USDC ready, then pay into the escrow (two approvals). */
export function EscrowCheckout({ orderId, wallet, amountUsdc, hasEscrow }: { orderId: string; wallet: string; amountUsdc: number; hasEscrow: boolean }) {
  const router = useRouter();
  const { s, load } = useUsdc();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function act(label: string, fn: () => Promise<void>) {
    setError(null);
    setBusy(label);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  async function pay() {
    await act("Creating the escrow…", async () => {
      if (!hasEscrow) await runStep(orderId, "deploy", wallet);
      setBusy("Paying into the escrow…");
      await runStep(orderId, "fund", wallet);
      router.push(`/receipts/${orderId}?new=1`);
    });
  }

  if (!s) return <p className="help">Checking your wallet…</p>;
  const needXlm = !s.exists || (!s.trustline && s.xlm < 1.6 && !getCavos()?.wallet);
  const steps = [
    { done: s.trustline, label: "Set up USDC in your wallet" },
    { done: s.usdc >= amountUsdc, label: `Have at least ${usd(amountUsdc)} USDC (you have ${usd(s.usdc)})` },
    { done: false, label: "Pay into the escrow" },
  ];

  return (
    <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
      <ol className="checklist">
        {steps.map((st, i) => (
          <li key={i} className={st.done ? "done" : ""}>
            {st.done ? <CheckIcon size={15} /> : <span className="num">{i + 1}</span>} {st.label}
          </li>
        ))}
      </ol>
      <Err msg={error} />
      {needXlm ? (
        <button type="button" className="btn btn-primary btn-block" disabled={Boolean(busy)} onClick={() => act("Adding free test XLM…", async () => { const r = await fundAction(); if (!r.ok) throw new Error(r.error); })}>
          {busy ? <Spinner /> : null} {busy ?? "Add free test XLM first"}
        </button>
      ) : !s.trustline ? (
        <button type="button" className="btn btn-primary btn-block" disabled={Boolean(busy)} onClick={() => act("Setting up USDC…", () => setUpUsdc(wallet))}>
          {busy ? <Spinner /> : null} {busy ?? "Set up USDC"}
        </button>
      ) : s.usdc < amountUsdc ? (
        <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
          <p className="help">Get free test USDC from Circle’s faucet: choose Stellar Testnet and paste your address.</p>
          <div className="row">
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                await navigator.clipboard.writeText(wallet).catch(() => {});
                setCopied(true);
              }}
            >
              {copied ? "Address copied" : "Copy my address"}
            </button>
            <a className="btn btn-sm" href="https://faucet.circle.com" target="_blank" rel="noopener noreferrer">
              Open Circle faucet <ExternalIcon size={13} />
            </a>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => act("Checking…", load)} disabled={Boolean(busy)}>
              I’ve got it
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-primary btn-block" disabled={Boolean(busy)} onClick={pay}>
          {busy ? <Spinner /> : null} {busy ?? `Pay ${usd(amountUsdc)} into escrow`}
        </button>
      )}
      {!busy && s.trustline && s.usdc >= amountUsdc && <p className="help">{hasEscrow ? "You’ll approve once: paying into the escrow." : "You’ll approve twice: creating the escrow, then paying into it."}</p>}
    </div>
  );
}

/** Buyer: release the payment once happy, or raise a problem. */
export function EscrowBuyerActions({ orderId, wallet, appName }: { orderId: string; wallet: string; appName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDispute, setConfirmDispute] = useState(false);
  async function act(label: string, fn: () => Promise<void>) {
    setError(null);
    setBusy(label);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
      <Err msg={error} />
      <div className="row">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={Boolean(busy)}
          onClick={() =>
            act("Approving…", async () => {
              await runStep(orderId, "approve", wallet);
              setBusy("Releasing the payment…");
              await runStep(orderId, "release", wallet);
            })
          }
        >
          {busy && !confirmDispute ? <Spinner /> : null} {busy && !confirmDispute ? busy : `Got it: release payment to ${appName}`}
        </button>
        {!confirmDispute ? (
          <button type="button" className="btn btn-sm btn-ghost" disabled={Boolean(busy)} onClick={() => setConfirmDispute(true)}>
            Report a problem
          </button>
        ) : (
          <button type="button" className="btn btn-sm" disabled={Boolean(busy)} onClick={() => act("Opening a dispute…", () => runStep(orderId, "dispute", wallet))}>
            {busy && confirmDispute ? <Spinner /> : null} Freeze payment and ask Findigo to decide
          </button>
        )}
      </div>
      <p className="help">Releasing takes two approvals in your wallet. A dispute keeps the money in escrow until Findigo settles it.</p>
    </div>
  );
}

/** Admin: settle a disputed escrow. */
export function ResolveButtons({ orderId, wallet }: { orderId: string; wallet: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function settle(refundBuyer: boolean) {
    setError(null);
    setBusy(refundBuyer ? "Refunding…" : "Paying the app…");
    try {
      await runStep(orderId, "resolve", wallet, refundBuyer);
      router.refresh();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
      <Err msg={error} />
      <div className="row">
        <button type="button" className="btn btn-sm" disabled={Boolean(busy)} onClick={() => settle(true)}>
          Refund buyer
        </button>
        <button type="button" className="btn btn-sm" disabled={Boolean(busy)} onClick={() => settle(false)}>
          Pay the app
        </button>
        {busy && (
          <span className="help">
            <Spinner /> {busy}
          </span>
        )}
      </div>
    </div>
  );
}

/** Developer: make sure the payout wallet can receive USDC from escrows. */
export function PayoutUsdcSetup({ wallet, payout }: { wallet: string; payout: string }) {
  const { s, load } = useUsdc();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (payout !== wallet) return <p className="help">Your payout wallet is a different wallet. Add a USDC trustline to it in that wallet so it can receive escrow payments.</p>;
  if (!s) return <p className="help">Checking…</p>;
  if (s.trustline)
    return (
      <p className="note note-green">
        <CheckIcon color="#148A5B" />
        <span>Your payout wallet can receive USDC from escrows.</span>
      </p>
    );
  return (
    <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
      <p className="help">To get paid from escrows, your payout wallet needs USDC set up.</p>
      <Err msg={error} />
      <button
        type="button"
        className="btn btn-sm"
        style={{ alignSelf: "flex-start" }}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            if (!s.exists || (s.xlm < 1.6 && !getCavos()?.wallet)) {
              const r = await fundAction();
              if (!r.ok) throw new Error(r.error);
            }
            await setUpUsdc(wallet);
            await load();
          } catch (e) {
            setError(friendlyError(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner /> : null} Set up USDC
      </button>
    </div>
  );
}
