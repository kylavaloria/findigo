"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cavosEnabled, clearCavosPending, markCavosPending, takeCavosPending, useCavosApi } from "@/lib/cavos-store";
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
  const cavos = useCavosApi();
  const [cavosBusy, setCavosBusy] = useState<string | null>(null);
  const running = useRef(false);

  const continueWithCavos = useCallback(async () => {
    const c = cavos;
    if (!c?.wallet || running.current) return;
    running.current = true;
    setError(null);
    try {
      const w = c.wallet;
      if (w.status === "needs-device-approval") {
        setCavosBusy("Approving this device…");
        await c.authorizeDevice();
      }
      if (w.status === "undeployed") {
        setCavosBusy("Creating your wallet…");
        // Free for you: Findigo's wallet partner covers the account setup.
        await w.create().catch(() => {});
      }
      setCavosBusy("Signing you in…");
      const ch = await fetch("/api/auth/challenge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: w.address }) });
      const challenge = await ch.json();
      if (!ch.ok) throw new Error(challenge.error ?? "Couldn’t start sign-in.");
      const sig = await w.signMessage(challenge.message);
      const v = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: "cavos",
          address: w.address,
          signer: sig.publicKey,
          nonce: challenge.nonce,
          signature: btoa(String.fromCharCode(...sig.signature)),
          next: takeCavosPending()?.next ?? next,
        }),
      });
      const done = await v.json();
      if (!v.ok) throw new Error(done.error ?? "Couldn’t finish sign-in.");
      clearCavosPending();
      try {
        if (c.userName) sessionStorage.setItem("fg_suggest_name", c.userName);
      } catch {}
      router.push(done.next);
      router.refresh();
    } catch (e) {
      clearCavosPending();
      setError(friendlyError(e));
      setCavosBusy(null);
    } finally {
      running.current = false;
    }
  }, [cavos, next, router]);

  // Back from Google (or the email code was accepted): finish signing in to Findigo.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (cavos?.isAuthenticated && cavos.wallet && takeCavosPending()) void continueWithCavos();
  }, [cavos, continueWithCavos]);

  useEffect(() => {
    if (cavos?.authError) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(cavos.authError);
      setCavosBusy(null);
    }
  }, [cavos?.authError]);

  function startCavos() {
    setError(null);
    markCavosPending(next);
    if (cavos?.isAuthenticated && cavos.wallet) return void continueWithCavos();
    setCavosBusy("Waiting for you to sign in…");
    cavos?.openModal();
  }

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
      {cavosEnabled() && (
        <>
          <p className="muted">New to web3? Use Google or your email. You get a Stellar wallet with no seed phrase and no app to install.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={startCavos} disabled={!cavos || cavos.isLoading || Boolean(cavosBusy)} aria-busy={Boolean(cavosBusy)}>
            {cavosBusy || !cavos ? <Spinner /> : null}
            {cavosBusy ?? (!cavos ? "Loading…" : "Continue with Google or email")}
          </button>
          {cavosBusy === "Waiting for you to sign in…" && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { clearCavosPending(); setCavosBusy(null); }}>
              Cancel
            </button>
          )}
          <div className="or" role="separator">
            <span>or use a Stellar wallet</span>
          </div>
        </>
      )}
      {state.step === "no-wallet" ? (
        <>
          <p className="muted">{cavosEnabled() ? "Prefer your own wallet? Findigo also works with Varial, a free Stellar wallet." : "Findigo uses Varial, a free Stellar wallet, so you can approve payments and signatures yourself. Nobody else holds your keys."}</p>
          <a className={`btn btn-block ${cavosEnabled() ? "" : "btn-primary"}`} href={WALLET_URL} target="_blank" rel="noopener noreferrer">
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
          <button type="button" className={`btn btn-block ${cavosEnabled() ? "" : "btn-primary"}`} onClick={signIn} disabled={state.step !== "ready"} aria-busy={state.step === "busy"}>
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
