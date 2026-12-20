import "server-only";
import { getServiceBySlugs } from "./registry";
import { startRun, type Run } from "./runs";
import { readInputs } from "./service-contract";
import { db, dbError } from "./supabase";
import { getWorkflow, stepInputs } from "./workflows";

export type WorkflowRun = {
  id: string;
  user_wallet: string;
  workflow_key: string;
  title: string;
  input: Record<string, unknown>;
  status: "pending" | "succeeded" | "failed";
  created_at: string;
  updated_at: string;
};

const W_COLS = "id, user_wallet, workflow_key, title, input, status, created_at, updated_at";
const R_COLS =
  "id, user_wallet, service_id, action_key, workflow_run_id, step, phase, status, input, reference, tx_hash, pending_xdr, open_url, note, created_at, updated_at";

type Fail = { ok: false; error: string };

export async function createWorkflowRun(wallet: string, key: string, raw: Record<string, unknown>): Promise<{ ok: true; id: string } | Fail> {
  const wf = getWorkflow(key);
  if (!wf) return { ok: false, error: "That task doesn’t exist." };
  const parsed = readInputs(wf.fields, raw);
  if (!parsed.ok) return parsed;
  const label = String(parsed.input[wf.fields[0].key] ?? "");
  const { data, error } = await db()
    .from("workflow_runs")
    .insert({ user_wallet: wallet, workflow_key: wf.key, title: label ? `${wf.title}: ${label}` : wf.title, input: parsed.input })
    .select("id")
    .single();
  if (error) throw dbError(error);
  return { ok: true, id: data.id };
}

export async function getWorkflowRun(id: string, wallet: string): Promise<{ wr: WorkflowRun; runs: Run[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [{ data: wr }, { data: runs }] = await Promise.all([
    db().from("workflow_runs").select(W_COLS).eq("id", id).eq("user_wallet", wallet).maybeSingle(),
    db().from("runs").select(R_COLS).eq("workflow_run_id", id).eq("user_wallet", wallet).order("created_at"),
  ]);
  if (!wr) return null;
  return { wr: wr as WorkflowRun, runs: (runs ?? []) as Run[] };
}

/** The latest attempt at each step (a step can be retried after a failure). */
export function latestByStep(runs: Run[]): Record<number, Run> {
  const out: Record<number, Run> = {};
  for (const r of runs) if (r.step) out[r.step] = r;
  return out;
}

/** Start (or retry) one step, filling its inputs from the answers and earlier steps. */
export async function startWorkflowStep(
  wallet: string,
  workflowRunId: string,
  step: number,
  idempotencyKey: string,
): Promise<{ ok: true; run: Run } | Fail> {
  const found = await getWorkflowRun(workflowRunId, wallet);
  if (!found) return { ok: false, error: "Task not found." };
  const wf = getWorkflow(found.wr.workflow_key);
  const def = wf?.steps[step - 1];
  if (!wf || !def) return { ok: false, error: "That step doesn’t exist." };
  const latest = latestByStep(found.runs);
  for (let i = 1; i < step; i++) {
    if (latest[i]?.status !== "succeeded") return { ok: false, error: `Finish step ${i} first.` };
  }
  const current = latest[step];
  if (current && current.status !== "failed") return { ok: true, run: current };
  const s = await getServiceBySlugs(def.provider, def.service);
  if (!s) return { ok: false, error: "This step’s provider isn’t available right now." };
  const refs: Record<number, string | null> = {};
  for (const [n, r] of Object.entries(latest)) refs[Number(n)] = r.reference;
  return startRun({
    wallet,
    serviceId: s.id,
    actionKey: def.action,
    rawInput: stepInputs(def, found.wr.input, refs),
    idempotencyKey,
    workflowRunId,
    step,
  });
}

/** Mark the task done once every step succeeded (or failed if the last attempt failed and isn't retried). */
export async function syncWorkflowStatus(id: string, wallet: string): Promise<void> {
  const found = await getWorkflowRun(id, wallet);
  if (!found) return;
  const wf = getWorkflow(found.wr.workflow_key);
  if (!wf) return;
  const latest = latestByStep(found.runs);
  const all = wf.steps.every((_, i) => latest[i + 1]?.status === "succeeded");
  const status = all ? "succeeded" : "pending";
  if (status !== found.wr.status) {
    await db().from("workflow_runs").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  }
}

export async function listWorkflowRuns(wallet: string): Promise<WorkflowRun[]> {
  const { data, error } = await db().from("workflow_runs").select(W_COLS).eq("user_wallet", wallet).order("created_at", { ascending: false }).limit(30);
  if (error) throw dbError(error);
  return (data ?? []) as WorkflowRun[];
}
