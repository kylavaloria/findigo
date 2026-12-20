import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { TaskForm } from "@/components/TaskForm";
import { currentWallet } from "@/lib/auth";
import { getServiceBySlugs } from "@/lib/registry";
import { getWorkflow } from "@/lib/workflows";

type Params = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return { title: getWorkflow((await params).key)?.title ?? "Task" };
}

export default async function TaskPage({ params }: Params) {
  const { key } = await params;
  const wf = getWorkflow(key);
  if (!wf) notFound();
  const wallet = await currentWallet();
  const services = await Promise.all(wf.steps.map((s) => getServiceBySlugs(s.provider, s.service)));
  const unavailable = wf.steps.filter((_, i) => !services[i] || services[i]!.provider.status !== "approved" || !services[i]!.enabled);
  const usesUsdc = wf.fields.some((f) => /USDC/.test(f.label));

  return (
    <>
      <SiteHeader current="tasks" />
      <main className="wrap" style={{ padding: "32px 20px 60px", maxWidth: 820 }}>
        <div className="stack" style={{ "--gap": "22px" } as React.CSSProperties}>
          <Link href="/tasks">← All tasks</Link>
          <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
            <h1 style={{ fontSize: 34 }}>{wf.title}</h1>
            <p className="muted">{wf.summary}</p>
          </div>
          <section className="card stack">
            <h2 style={{ fontSize: 18 }}>What happens</h2>
            <ol className="steps">
              {wf.steps.map((s, i) => (
                <li key={s.title} className="step">
                  <span className="step-num">{i + 1}</span>
                  <div>
                    <strong>{s.title}</strong>
                    <p className="help">
                      with {services[i]?.provider.name ?? s.provider} · {s.why}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          {unavailable.length > 0 && (
            <p className="note note-amber">
              <span>Some steps’ apps aren’t available right now: {unavailable.map((s) => s.title).join(", ")}.</span>
            </p>
          )}
          {usesUsdc && (
            <p className="note">
              <span>
                The deposit is held in testnet <strong>USDC</strong>. Add a USDC trustline in Varial and get test USDC from{" "}
                <a href="https://faucet.circle.com" target="_blank" rel="noopener noreferrer">
                  Circle’s faucet
                </a>{" "}
                (choose Stellar Testnet) before the funding step.
              </span>
            </p>
          )}
          <section className="card stack">
            <h2 style={{ fontSize: 18 }}>Details</h2>
            {wallet ? (
              <TaskForm taskKey={wf.key} fields={wf.fields} />
            ) : (
              <Link className="btn btn-primary" style={{ alignSelf: "flex-start" }} href={`/sign-in?next=/tasks/${wf.key}`}>
                Sign in to start
              </Link>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
