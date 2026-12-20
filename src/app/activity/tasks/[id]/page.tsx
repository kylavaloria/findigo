import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { StatusPill } from "@/components/StatusPill";
import { TaskSteps, type StepInfo } from "@/components/TaskSteps";
import { requireWallet } from "@/lib/auth";
import { getServiceBySlugs } from "@/lib/registry";
import { getWorkflowRun, latestByStep } from "@/lib/workflow-runs";
import { getWorkflow } from "@/lib/workflows";

export const metadata: Metadata = { title: "Task" };

export default async function TaskRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wallet = await requireWallet(`/activity/tasks/${id}`);
  const found = await getWorkflowRun(id, wallet);
  if (!found) notFound();
  const wf = getWorkflow(found.wr.workflow_key);
  if (!wf) notFound();
  const latest = latestByStep(found.runs);
  const services = await Promise.all(wf.steps.map((s) => getServiceBySlugs(s.provider, s.service)));
  const steps: StepInfo[] = wf.steps.map((s, i) => {
    const svc = services[i];
    const action = svc?.definition.actions.find((a) => a.key === s.action);
    const r = latest[i + 1];
    return {
      n: i + 1,
      title: s.title,
      why: s.why,
      providerName: svc?.provider.name ?? s.provider,
      available: Boolean(svc && action && svc.provider.status === "approved" && svc.enabled),
      returnLabel: action?.connector.type === "hosted" ? action.connector.returnLabel : undefined,
      run: r
        ? {
            id: r.id,
            phase: r.phase,
            status: r.status,
            reference: r.reference,
            tx_hash: r.tx_hash,
            pending_xdr: r.pending_xdr,
            open_url: r.open_url,
            note: r.note,
            action_key: r.action_key,
            step: r.step,
            workflow_run_id: r.workflow_run_id,
            created_at: r.created_at,
          }
        : null,
    };
  });

  return (
    <>
      <SiteHeader current="activity" />
      <main className="wrap" style={{ padding: "32px 20px 60px", maxWidth: 820 }}>
        <div className="stack" style={{ "--gap": "20px" } as React.CSSProperties}>
          <Link href="/activity">← Activity</Link>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h1 style={{ fontSize: 30 }}>{found.wr.title}</h1>
            <StatusPill status={found.wr.status} />
          </div>
          <TaskSteps workflowRunId={found.wr.id} steps={steps} wallet={wallet} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
