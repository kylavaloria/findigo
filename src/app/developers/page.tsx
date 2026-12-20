import type { Metadata } from "next";
import Link from "next/link";
import { AppLogo } from "@/components/cards";
import { AppForm } from "@/components/dev";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { currentWallet } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { listAppsOwnedBy } from "@/lib/catalog";

export const metadata: Metadata = { title: "For developers" };

export default async function DevelopersPage() {
  const wallet = await currentWallet();
  const mine = wallet ? await listAppsOwnedBy(wallet) : [];
  return (
    <>
      <SiteHeader current="developers" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", "--gap": "26px" } as React.CSSProperties}>
        <div className="stack" style={{ "--gap": "8px", maxWidth: 780 } as React.CSSProperties}>
          <h1 style={{ fontSize: 36 }}>Get your Stellar app discovered</h1>
          <p className="muted" style={{ fontSize: 17 }}>
            {BRAND.name} is where people curious about web3 come to find apps and use them. List your products and services, and buyers pay your wallet
            directly, with a receipt on Stellar. No marketplace or checkout to build.
          </p>
          <div className="row help" style={{ "--gap": "18px" } as React.CSSProperties}>
            <span>✓ Free to list</span>
            <span>✓ Paid straight to your wallet</span>
            <span>✓ Orders by webhook or dashboard</span>
            <Link href="/developers/docs">Read the docs →</Link>
          </div>
        </div>

        <div className="grid" style={{ alignItems: "start" }}>
          <section className="card stack">
            <h2 style={{ fontSize: 20 }}>Your apps</h2>
            {!wallet ? (
              <Link className="btn btn-primary" style={{ alignSelf: "flex-start" }} href="/sign-in?next=/developers">
                Sign in to list your app
              </Link>
            ) : mine.length === 0 ? (
              <p className="muted">None yet. Register your first app.</p>
            ) : (
              <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0, "--gap": "12px" } as React.CSSProperties}>
                {mine.map((a) => (
                  <li key={a.id}>
                    <Link href={`/developers/apps/${a.id}`} className="row" style={{ flexWrap: "nowrap", textDecoration: "none", color: "inherit" }}>
                      <AppLogo app={a} size={38} />
                      <strong style={{ flex: 1 }}>{a.name}</strong>
                      <StatusPill status={a.status} label={a.status === "pending" ? "In review" : undefined} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {wallet && (
            <section className="card stack">
              <h2 style={{ fontSize: 20 }}>Register an app</h2>
              <AppForm />
            </section>
          )}
        </div>

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>How it works</h2>
          <ol className="steps">
            {[
              ["Register your app", "Name, tagline, category and the wallet that receives payments."],
              ["Add products and services", "Title, price in XLM, photos and details. Preview them before you’re approved."],
              ["Get approved", "Findigo reviews new apps so people can trust what they find here."],
              ["Get orders", "Buyers pay your wallet directly. See orders in your dashboard or get them by webhook, then mark them delivered."],
              ["Earn trust", "Purchases recorded on Stellar and reviews from real buyers show on your app page and help you trend."],
            ].map(([t, d], i) => (
              <li key={t} className="step">
                <span className="step-num">{i + 1}</span>
                <div>
                  <strong>{t}</strong>
                  <p className="help">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
