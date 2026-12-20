import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProviderForm, SecretForm, ServiceEditor } from "@/components/dev/forms";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { isAdmin, requireWallet } from "@/lib/auth";
import { healthByProvider, recentLogs } from "@/lib/health";
import { getProvider, listServicesOf } from "@/lib/registry";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Your app" };

const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "Asia/Manila" });

export default async function ProviderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wallet = await requireWallet(`/developers/providers/${id}`);
  const p = await getProvider(id);
  if (!p || (p.owner_wallet !== wallet && !isAdmin(wallet))) notFound();
  const [services, { data: secret }, health, logs] = await Promise.all([
    listServicesOf(p.id),
    db().from("provider_secrets").select("hint").eq("provider_id", p.id).eq("name", "apiKey").maybeSingle(),
    healthByProvider([p.id]),
    recentLogs({ providerId: p.id }, 20),
  ]);
  const h = health[p.id];

  return (
    <>
      <SiteHeader current="developers" />
      <main className="wrap stack" style={{ padding: "32px 20px 60px", "--gap": "22px" } as React.CSSProperties}>
        <Link href="/developers">← Your apps</Link>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h1 style={{ fontSize: 32 }}>{p.name}</h1>
          <StatusPill status={p.status} label={p.status === "pending" ? "Waiting for review" : undefined} />
        </div>
        {p.review_note && (
          <p className="note note-amber">
            <span>
              <strong>Note from the reviewers:</strong> {p.review_note}
            </span>
          </p>
        )}

        <div className="grid" style={{ alignItems: "start" }}>
          <section className="card stack">
            <h2 style={{ fontSize: 19 }}>Details</h2>
            <ProviderForm provider={p} />
          </section>
          <section className="card stack">
            <h2 style={{ fontSize: 19 }}>API key</h2>
            <SecretForm providerId={p.id} hint={secret?.hint ?? null} />
            <h2 style={{ fontSize: 19, marginTop: 10 }}>Last 24 hours</h2>
            {h ? (
              <dl className="row" style={{ "--gap": "22px", margin: 0 } as React.CSSProperties}>
                <div>
                  <dt className="help">Calls</dt>
                  <dd style={{ margin: 0, fontWeight: 700, fontSize: 22 }}>{h.calls}</dd>
                </div>
                <div>
                  <dt className="help">Succeeded</dt>
                  <dd style={{ margin: 0, fontWeight: 700, fontSize: 22 }}>{Math.round((h.ok / h.calls) * 100)}%</dd>
                </div>
                <div>
                  <dt className="help">Avg time</dt>
                  <dd style={{ margin: 0, fontWeight: 700, fontSize: 22 }}>{h.avgMs} ms</dd>
                </div>
              </dl>
            ) : (
              <p className="muted">No calls yet. Try your service to see it here.</p>
            )}
          </section>
        </div>

        <section className="stack">
          <h2 style={{ fontSize: 22 }}>Services</h2>
          {services.map(({ row, service }) => (
            <article key={String(row.id)} className="card stack">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h3 style={{ fontSize: 18 }}>{service?.definition.name ?? String(row.slug)}</h3>
                <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
                  <span className={`pill ${row.enabled ? "pill-green" : ""}`}>{row.enabled ? "On" : "Off"}</span>
                  {service && (
                    <Link className="btn btn-sm" href={`/services/${p.slug}/${String(row.slug)}`}>
                      Try it
                    </Link>
                  )}
                </div>
              </div>
              <ServiceEditor
                providerId={p.id}
                service={{ id: String(row.id), slug: String(row.slug), enabled: Boolean(row.enabled), json: JSON.stringify(row.definition, null, 2), invalid: !service }}
              />
            </article>
          ))}
          <article className="card stack">
            <h3 style={{ fontSize: 18 }}>Add a service</h3>
            <ServiceEditor providerId={p.id} />
          </article>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 19 }}>Recent connector calls</h2>
          {logs.length === 0 ? (
            <p className="muted">None yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Connector</th>
                    <th>Step</th>
                    <th>Result</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td>{when(l.created_at)}</td>
                      <td>{l.connector.toUpperCase()}</td>
                      <td>{l.phase}</td>
                      <td>{l.ok ? <span className="pill pill-green">OK</span> : <span className="pill pill-red" title={l.error ?? ""}>{l.http_status ?? "Error"}</span>} {l.error && <span className="help">{l.error}</span>}</td>
                      <td>{l.duration_ms} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
