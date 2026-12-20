import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { ArrowRight } from "@/components/icons";
import { WORKFLOWS } from "@/lib/workflows";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <>
      <SiteHeader current="tasks" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", "--gap": "22px" } as React.CSSProperties}>
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <h1 style={{ fontSize: 34 }}>Tasks</h1>
          <p className="muted">Everyday things that need more than one app. Findigo walks you through each step with the right app.</p>
        </div>
        <div className="grid">
          {WORKFLOWS.map((w) => (
            <Link key={w.key} href={`/tasks/${w.key}`} className="card card-link stack" style={{ "--gap": "12px" } as React.CSSProperties}>
              <h2 style={{ fontSize: 22 }}>{w.title}</h2>
              <p className="muted">{w.summary}</p>
              <ol style={{ margin: 0, paddingLeft: 20, color: "var(--ink-2)", fontSize: 15 }}>
                {w.steps.map((s) => (
                  <li key={s.title}>{s.title}</li>
                ))}
              </ol>
              <span className="row" style={{ color: "var(--indigo)", fontWeight: 600 }}>
                Start <ArrowRight />
              </span>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
