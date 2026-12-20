import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { requireWallet } from "@/lib/auth";
import { listRuns } from "@/lib/runs";
import { listWorkflowRuns } from "@/lib/workflow-runs";

export const metadata: Metadata = { title: "Activity" };

const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

export default async function ActivityPage() {
  const wallet = await requireWallet("/activity");
  const [tasks, runs] = await Promise.all([listWorkflowRuns(wallet), listRuns(wallet)]);
  return (
    <>
      <SiteHeader current="activity" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", "--gap": "26px" } as React.CSSProperties}>
        <h1 style={{ fontSize: 34 }}>Activity</h1>
        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Tasks</h2>
          {tasks.length === 0 ? (
            <p className="muted">
              No tasks yet. <Link href="/tasks">Start one</Link>
            </p>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Started</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link href={`/activity/tasks/${t.id}`}>{t.title}</Link>
                    </td>
                    <td>{when(t.created_at)}</td>
                    <td>
                      <StatusPill status={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card stack">
          <h2 style={{ fontSize: 20 }}>Everything you did, across apps</h2>
          {runs.length === 0 ? (
            <p className="muted">Nothing yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>App</th>
                    <th>When</th>
                    <th>Status</th>
                    <th>Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {r.service?.name ?? "Service"} <span className="help">· {r.action_key.replace(/_/g, " ")}</span>
                      </td>
                      <td>{r.service?.provider}</td>
                      <td>{when(r.created_at)}</td>
                      <td>
                        <StatusPill
                          status={r.phase === "awaiting_signature" || r.phase === "awaiting_user" ? "pending" : r.status}
                          label={r.phase === "awaiting_signature" ? "Needs approval" : r.phase === "awaiting_user" ? "Waiting on you" : undefined}
                        />
                      </td>
                      <td className="mono">
                        {r.tx_hash ? (
                          <a href={`https://stellar.expert/explorer/testnet/tx/${r.tx_hash}`} target="_blank" rel="noopener noreferrer">
                            {r.tx_hash.slice(0, 10)}…
                          </a>
                        ) : r.reference ? (
                          `${r.reference.slice(0, 12)}…`
                        ) : (
                          "—"
                        )}
                      </td>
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
