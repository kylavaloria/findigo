import type { Metadata } from "next";
import Link from "next/link";
import { ProviderForm } from "@/components/dev/forms";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { currentWallet } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { listProviders } from "@/lib/registry";

export const metadata: Metadata = { title: "For developers" };

export default async function DevelopersPage() {
  const wallet = await currentWallet();
  const mine = wallet ? await listProviders({ owner: wallet }) : [];
  return (
    <>
      <SiteHeader current="developers" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", "--gap": "24px" } as React.CSSProperties}>
        <div className="stack" style={{ "--gap": "8px", maxWidth: 760 } as React.CSSProperties}>
          <h1 style={{ fontSize: 34 }}>List your Stellar app on {BRAND.name}</h1>
          <p className="muted">
            Keep your app and your users’ wallets as they are. Describe what your app can do in one service contract, choose how {BRAND.name} reaches it
            (your REST API, your MCP server, or just your web page), and people can use it here and inside multi-app tasks.
          </p>
          <p>
            <Link href="/developers/docs">Read the service contract docs →</Link>
          </p>
        </div>

        <div className="grid" style={{ alignItems: "start" }}>
          <section className="card stack">
            <h2 style={{ fontSize: 20 }}>Your apps</h2>
            {!wallet ? (
              <Link className="btn btn-primary" style={{ alignSelf: "flex-start" }} href="/sign-in?next=/developers">
                Sign in to register an app
              </Link>
            ) : mine.length === 0 ? (
              <p className="muted">None yet. Register your first one.</p>
            ) : (
              <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0, "--gap": "10px" } as React.CSSProperties}>
                {mine.map((p) => (
                  <li key={p.id} className="row" style={{ justifyContent: "space-between" }}>
                    <Link href={`/developers/providers/${p.id}`} style={{ fontWeight: 600 }}>
                      {p.name}
                    </Link>
                    <StatusPill status={p.status} label={p.status === "pending" ? "Waiting for review" : undefined} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {wallet && (
            <section className="card stack">
              <h2 style={{ fontSize: 20 }}>Register an app</h2>
              <ProviderForm />
            </section>
          )}
        </div>

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>How it works</h2>
          <ol className="steps">
            {[
              ["Register your app", "Name, description and website. It stays private until an admin approves it."],
              ["Add services", "Paste a service definition: inputs, and a connector for each action (REST, MCP or hosted page)."],
              ["Save your API key", "Stored encrypted; connectors send it in the header you choose."],
              ["Test it yourself", "Use your service while it’s pending. Every call is logged on your app’s page."],
              ["Get approved", "Once approved, it shows up in Discover and can be used in tasks."],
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
