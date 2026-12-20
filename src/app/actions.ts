"use server";

import { redirect } from "next/navigation";
import { currentWallet } from "@/lib/auth";
import { refreshRun, returnFromProvider, startRun, submitSigned, type Run } from "@/lib/runs";
import { friendbot } from "@/lib/stellar";
import { createWorkflowRun, startWorkflowStep, syncWorkflowStatus } from "@/lib/workflow-runs";

/** What the browser needs to show a run (no secrets, no raw provider payloads). */
export type RunView = Pick<
  Run,
  "id" | "phase" | "status" | "reference" | "tx_hash" | "pending_xdr" | "open_url" | "note" | "action_key" | "step" | "workflow_run_id" | "created_at"
>;

type Result = { ok: true; run: RunView } | { ok: false; error: string };

function view(r: Run): RunView {
  const { id, phase, status, reference, tx_hash, pending_xdr, open_url, note, action_key, step, workflow_run_id, created_at } = r;
  return { id, phase, status, reference, tx_hash, pending_xdr, open_url, note, action_key, step, workflow_run_id, created_at };
}

async function wallet(next: string): Promise<string> {
  const w = await currentWallet();
  if (!w) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return w;
}

async function after(r: { ok: true; run: Run } | { ok: false; error: string }, w: string): Promise<Result> {
  if (!r.ok) return r;
  if (r.run.workflow_run_id) await syncWorkflowStatus(r.run.workflow_run_id, w);
  return { ok: true, run: view(r.run) };
}

export async function startAction(serviceId: string, actionKey: string, input: Record<string, unknown>, idempotencyKey: string, back: string): Promise<Result> {
  const w = await wallet(back);
  return after(await startRun({ wallet: w, serviceId, actionKey, rawInput: input ?? {}, idempotencyKey }), w);
}

export async function signAction(runId: string, signedXdr: string): Promise<Result> {
  const w = await wallet("/activity");
  return after(await submitSigned(runId, w, signedXdr), w);
}

export async function returnAction(runId: string, pasted: string): Promise<Result> {
  const w = await wallet("/activity");
  return after(await returnFromProvider(runId, w, pasted), w);
}

export async function refreshAction(runId: string): Promise<Result> {
  const w = await wallet("/activity");
  return after(await refreshRun(runId, w), w);
}

export async function fundAction(): Promise<{ ok: true } | { ok: false; error: string }> {
  const w = await wallet("/");
  try {
    await friendbot(w);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn’t add test XLM." };
  }
}

export async function createTask(key: string, input: Record<string, unknown>): Promise<{ ok: false; error: string }> {
  const w = await wallet(`/tasks/${key}`);
  const r = await createWorkflowRun(w, key, input ?? {});
  if (!r.ok) return r;
  redirect(`/activity/tasks/${r.id}`);
}

export async function startTaskStep(workflowRunId: string, step: number, idempotencyKey: string): Promise<Result> {
  const w = await wallet(`/activity/tasks/${workflowRunId}`);
  return after(await startWorkflowStep(w, workflowRunId, step, idempotencyKey), w);
}
