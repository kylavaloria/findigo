import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewControls } from "@/components/dev/forms";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { isAdmin, requireWallet } from "@/lib/auth";
import { shortAddress } from "@/lib/format";
import { healthByProvider, recentLogs } from "@/lib/health";
import { listProviders } from "@/lib/registry";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Admin" };

const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

export default async function AdminPage() {
  const wallet = await requireWallet("/admin");
  if (!isAdmin(wallet)) notFound();
  const [providers, health, errors, { count: runCount }, { count: doneCount }, { data: users }] = await Promise.all([
    listProviders(),
    healthByProvider(),
    recentLogs({ errorsOnly: true }, 15),
    db().from("runs").select("id", { count: "exact", head: true }),
    db().from("workflow_runs").select("id", { count: "exact", head: true }).eq("status", "succeeded"),
    db().from("runs").select("user_wallet").limit(5000),
  ]);
  const order = { pending: 0, approved: 1, suspended: 2, rejected: 3 } as const;
  providers.sort((a, b) => order[a.status] - order[b.status]);
  const names = Object.fromEntries(providers.map((p) => [p.id, p.name]));
  const people = new Set((users ?? []).map((u) => u.user_wallet)).size;

  return (
    <>
      <SiteHeader current="admin" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", "--gap": "22px" } as React.CSSProperties}>
        <h1 style={{ fontSize: 34 }}>Admin</h1>
        <div className="grid">
          {[
            ["Apps listed", providers.filter((p) => p.status === "approved").length],
            ["Waiting for review", providers.filter((p) => p.status === "pending").length],
            ["Actions run", runCount ?? 0],
            ["Multi-app tasks completed", doneCount ?? 0],
            ["People", people],
          ].map(([k, v]) => (
            <div key={String(k)} className="card">
              <p className="help">{k}</p>
              <p style={{ fontSize: 30, fontWeight: 700, fontFamily: "var(--font-head)" }}>{v}</p>
            </div>
          ))}
        </div>

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Providers</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="data">
              <thead>
                <tr>
                  <th>App</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Connector health (24h)</th>
                  <th style={{ minWidth: 280 }}>Review</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((p) => {
                  const h = health[p.id];
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/developers/providers/${p.id}`} style={{ fontWeight: 600 }}>
                          {p.name}
                        </Link>
                        <p className="help">{p.kind === "first_party" ? "Run by Findigo" : p.website ?? ""}</p>
                      </td>
                      <td className="mono">{p.owner_wallet ? shortAddress(p.owner_wallet) : "—"}</td>
                      <td>
                        <StatusPill status={p.status} label={p.status === "pending" ? "Pending" : undefined} />
                      </td>
                      <td>
                        {h ? (
                          <>
                            {h.ok}/{h.calls} ok · {h.avgMs} ms
                            {h.lastError && <p className="help">Last error: {h.lastError}</p>}
                          </>
                        ) : (
                          <span className="help">No calls</span>
                        )}
                      </td>
                      <td>
                        <ReviewControls providerId={p.id} status={p.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Recent connector errors</h2>
          {errors.length === 0 ? (
            <p className="muted">None.</p>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>When</th>
                  <th>App</th>
                  <th>Connector</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {errors.map((l) => (
                  <tr key={l.id}>
                    <td>{when(l.created_at)}</td>
                    <td>{l.provider_id ? names[l.provider_id] : "—"}</td>
                    <td>
                      {l.connector.toUpperCase()} · {l.phase}
                    </td>
                    <td>{l.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
