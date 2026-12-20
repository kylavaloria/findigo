import type { Metadata } from "next";
import Link from "next/link";
import { FundButton } from "@/components/buyer";
import { ExternalIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { currentWallet } from "@/lib/auth";
import { getProfile } from "@/lib/profiles";

export const metadata: Metadata = { title: "New to web3? Start here" };

export default async function StartPage() {
  const wallet = await currentWallet();
  const profile = await getProfile(wallet);
  const steps: [string, React.ReactNode][] = [
    [
      "Sign in",
      profile ? (
        <>
          You’re signed in as <strong>{profile.name}</strong> (@{profile.username}).
        </>
      ) : wallet ? (
        <>
          You’re signed in. <Link href="/welcome?next=/start">Add your name and username</Link>.
        </>
      ) : (
        <>
          <Link href="/sign-in?next=/start">Continue with Google or your email</Link>. Findigo makes a Stellar wallet for you: no app to install, no recovery
          phrase to write down. That wallet is your account for every app here.
        </>
      ),
    ],
    [
      "Get free test XLM",
      wallet ? (
        <>
          <FundButton />
          <span className="help" style={{ display: "block", marginTop: 8 }}>
            Findigo runs on Stellar’s test network for now, so this is play money. Nothing here costs real money.
          </span>
        </>
      ) : (
        "Sign in first, then come back here for free test XLM. It’s play money: nothing here costs real money yet."
      ),
    ],
    [
      "Try your first app",
      <>
        Pick something under 5 XLM from the <Link href="/">home page</Link>, buy it, and check your receipt. You paid the app directly, and anyone can
        check the payment on Stellar.
      </>,
    ],
    [
      "Book a service safely",
      <>
        Services marked <span className="pill pill-escrow">Escrow</span> hold your payment in a Trustless Work escrow until you confirm the job is done. If
        something goes wrong, you report it and Findigo decides.
      </>,
    ],
  ];
  return (
    <>
      <SiteHeader current="start" />
      <main className="wrap" style={{ padding: "36px 20px 60px", maxWidth: 760 }}>
        <div className="stack" style={{ "--gap": "20px" } as React.CSSProperties}>
          <h1 style={{ fontSize: 36 }}>New to web3? Start here.</h1>
          <p className="muted" style={{ fontSize: 17 }}>
            Web3 apps let you pay and own things without a middleman holding your money. Findigo puts many of them in one place, so you only set up once.
          </p>
          <ol className="steps">
            {steps.map(([t, body], i) => (
              <li key={t} className="card step">
                <span className="step-num current">{i + 1}</span>
                <div className="stack" style={{ "--gap": "6px", flex: 1 } as React.CSSProperties}>
                  <strong style={{ fontSize: 18 }}>{t}</strong>
                  <div className="muted">{body}</div>
                </div>
              </li>
            ))}
          </ol>
          <section className="card stack" style={{ "--gap": "8px" } as React.CSSProperties}>
            <h2 style={{ fontSize: 19 }}>Why trust it?</h2>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              <li>You approve every payment yourself. Findigo never holds your money or your wallet’s keys.</li>
              <li>Every purchase has a receipt recorded on Stellar that anyone can check.</li>
              <li>Escrow services keep your money in a contract, not with the seller, until you say it’s done.</li>
              <li>Apps are reviewed before they appear, and only real buyers can leave reviews.</li>
            </ul>
          </section>
          <section className="card stack" style={{ "--gap": "6px" } as React.CSSProperties}>
            <h2 style={{ fontSize: 17 }}>Already have a Stellar wallet?</h2>
            <p className="muted">
              Sign in with{" "}
              <a href="https://varialwallet.com" target="_blank" rel="noopener noreferrer">
                Varial <ExternalIcon size={13} />
              </a>{" "}
              instead. Set it to Test Net first (Settings → Network → Test Net).
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
