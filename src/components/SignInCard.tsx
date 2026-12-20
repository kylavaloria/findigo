"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { friendlyError } from "@/lib/errors";
import { shortAddress } from "@/lib/format";
import { WALLET_URL, connectWallet, hasWallet, signText, usesMobileWallet } from "@/lib/wallet";
import { AlertIcon, ExternalIcon, Spinner, WalletIcon } from "./icons";

type State = { step: "checking" } | { step: "no-wallet" } | { step: "ready" } | { step: "busy"; label: string };

/** Sign in by signing a one-time message with Varial (extension on laptops, app on phones). */
export function SignInCard({ next }: { next: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ step: "checking" });
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState(false);

  const check = useCallback(async () => {
    setError(null);
    setPhone(usesMobileWallet());
    setState((await hasWallet()) ? { step: "ready" } : { step: "no-wallet" });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [check]);

  async function signIn() {
    setError(null);
    try {
      setState({ step: "busy", label: "Connecting Varial…" });
      const c = await connectWallet();
      if ("error" in c) {
        if (c.error.kind === "not-installed") return setState({ step: "no-wallet" });
        throw new Error(c.error.kind === "declined" ? "The connection was declined in Varial." : c.error.message);
      }
      setState({ step: "busy", label: `Approve sign-in for ${shortAddress(c.address)}…` });
      const ch = await fetch("/api/auth/challenge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: c.address }) });
      const challenge = await ch.json();
      if (!ch.ok) throw new Error(challenge.error ?? "Couldn’t start sign-in.");
      const signed = await signText(challenge.message, c.address);
      if ("error" in signed) throw new Error(signed.error.kind === "declined" ? "Sign-in was declined in Varial." : signed.error.message);
      const v = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: c.address, nonce: challenge.nonce, signature: signed.signature, next }),
      });
      const done = await v.json();
      if (!v.ok) throw new Error(done.error ?? "Couldn’t finish sign-in.");
      router.push(done.next);
      router.refresh();
    } catch (e) {
      setError(friendlyError(e));
      setState({ step: "ready" });
    }
  }

  return (
    <section className="card stack" style={{ maxWidth: 460, margin: "0 auto", padding: 30 }}>
      <h1 style={{ fontSize: 30 }}>Sign in</h1>
      {state.step === "no-wallet" ? (
        <>
          <p className="muted">Findigo uses Varial, a free Stellar wallet, so you can approve payments and signatures yourself. Nobody else holds your keys.</p>
          <a className="btn btn-primary btn-block" href={WALLET_URL} target="_blank" rel="noopener noreferrer">
            Get Varial <ExternalIcon />
          </a>
          <button type="button" className="btn btn-block" onClick={check}>
            I’ve installed it
          </button>
          <p className="help">Set Varial to Test Net in Settings → Network.</p>
        </>
      ) : (
        <>
          <p className="muted">Connect your wallet and approve a short message. It doesn’t send anything or cost anything.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={signIn} disabled={state.step !== "ready"} aria-busy={state.step === "busy"}>
            {state.step === "ready" ? <WalletIcon /> : <Spinner />}
            {state.step === "busy" ? state.label : state.step === "checking" ? "Looking for your wallet…" : "Connect Varial"}
          </button>
          {phone && <p className="help">This opens the Varial app. Approve there, then come back.</p>}
        </>
      )}
      {error && (
        <p className="note note-red" role="alert">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
    </section>
  );
}
