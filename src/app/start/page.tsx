import type { Metadata } from "next";
import Link from "next/link";
import { FundButton } from "@/components/buyer";
import { ExternalIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { currentWallet } from "@/lib/auth";

export const metadata: Metadata = { title: "New to web3? Start here" };

export default async function StartPage() {
  const wallet = await currentWallet();
  const steps: [string, React.ReactNode][] = [
    [
      "Get a wallet",
      <>
        A wallet is your account for every app here. Install{" "}
        <a href="https://varialwallet.com" target="_blank" rel="noopener noreferrer">
          Varial <ExternalIcon size={13} />
        </a>{" "}
        (browser extension, or the app on your phone) and create a wallet. Write down the recovery phrase and keep it private: it’s the only way back
        into your wallet.
      </>,
    ],
    ["Switch to Test Net", "In Varial, open Settings → Network → Test Net. Everything on Findigo right now uses test money, so nothing costs real money."],
    [
      "Sign in",
      wallet ? (
        "You’re signed in."
      ) : (
        <>
          <Link href="/sign-in?next=/start">Sign in to Findigo</Link> and approve a short message in Varial. It doesn’t send anything or cost anything.
        </>
      ),
    ],
    ["Get free test XLM", wallet ? <FundButton /> : "Sign in first, then come back here for free test XLM."],
    [
      "Try your first app",
      <>
        Pick something under 5 XLM from the <Link href="/">home page</Link>, buy it, and check your receipt. That’s web3: you paid the app directly, and
        anyone can verify it.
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
              <li>You approve every payment yourself, in your wallet. Findigo never holds your money or keys.</li>
              <li>Every purchase has a receipt recorded on Stellar that anyone can check.</li>
              <li>Apps are reviewed before they appear, and only real buyers can leave reviews.</li>
            </ul>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
