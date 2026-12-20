import "server-only";
import { referenceFrom, runPhase, type CallLog, type Phase } from "./connectors";
import { canUse, getService, providerSecrets, type ServiceWithProvider } from "./registry";
import { readInputs, type Action, type ActionResult, type RunStatus } from "./service-contract";
import { db, dbError } from "./supabase";

/**
 * Runs: one person doing one action of one service. A run moves through
 * prepare → (awaiting_signature → submit) | (awaiting_user → status) → done,
 * and every connector call is logged for the provider and the admins.
 */

export type Run = {
  id: string;
  user_wallet: string;
  service_id: string;
  action_key: string;
  workflow_run_id: string | null;
  step: number | null;
  phase: "prepare" | "awaiting_signature" | "awaiting_user" | "done";
  status: RunStatus;
  input: Record<string, unknown>;
  reference: string | null;
  tx_hash: string | null;
  pending_xdr: string | null;
  open_url: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

const R_COLS =
  "id, user_wallet, service_id, action_key, workflow_run_id, step, phase, status, input, reference, tx_hash, pending_xdr, open_url, note, created_at, updated_at";

type Fail = { ok: false; error: string };

async function log(s: ServiceWithProvider, action: Action, runId: string | null, phase: Phase, l: CallLog) {
  await db().from("connector_logs").insert({
    provider_id: s.provider.id,
    service_id: s.id,
    run_id: runId,
    connector: action.connector.type,
    phase,
    ok: l.ok,
    http_status: l.httpStatus ?? null,
    duration_ms: l.durationMs,
    error: l.error ?? null,
  });
}

/** Store what a connector returned on the run. */
async function apply(runId: string, r: ActionResult): Promise<Run> {
  const patch: Record<string, unknown> =
    r.kind === "needs_signature"
      ? { phase: "awaiting_signature", pending_xdr: r.xdr, reference: r.reference ?? null, note: r.note ?? null, result: r.data ?? null }
      : r.kind === "open_page"
        ? { phase: "awaiting_user", open_url: r.url, note: r.note ?? null }
        : {
            phase: "done",
            status: r.status,
            pending_xdr: null,
            ...(r.reference ? { reference: r.reference } : {}),
            ...(r.txHash ? { tx_hash: r.txHash } : {}),
            note: r.note ?? null,
            result: r.data ?? null,
          };
  patch.updated_at = new Date().toISOString();
  const { data, error } = await db().from("runs").update(patch).eq("id", runId).select(R_COLS).single();
  if (error) throw dbError(error);
  return data as Run;
}

async function context(s: ServiceWithProvider, run: Pick<Run, "id" | "input" | "user_wallet" | "reference">, extra: { signedXdr?: string } = {}) {
  return {
    input: run.input,
    user: { wallet: run.user_wallet },
    reference: run.reference ?? undefined,
    signedXdr: extra.signedXdr,
    secret: await providerSecrets(s.provider.id),
    config: s.definition.config,
    run: { id: run.id },
  };
}

function actionOf(s: ServiceWithProvider, key: string): Action | undefined {
  return s.definition.actions.find((a) => a.key === key);
}

export async function getRun(id: string, wallet: string): Promise<Run | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("runs").select(R_COLS).eq("id", id).eq("user_wallet", wallet).maybeSingle();
  return (data as Run | null) ?? null;
}

/** Start an action. The same idempotency key never runs twice; it returns the first run. */
export async function startRun(a: {
  wallet: string;
  serviceId: string;
  actionKey: string;
  rawInput: Record<string, unknown>;
  idempotencyKey: string;
  workflowRunId?: string;
  step?: number;
}): Promise<{ ok: true; run: Run } | Fail> {
  if (!/^[0-9a-zA-Z-]{8,80}$/.test(a.idempotencyKey)) return { ok: false, error: "Missing request id. Refresh and try again." };
  const { data: existing } = await db().from("runs").select(R_COLS).eq("idempotency_key", a.idempotencyKey).maybeSingle();
  if (existing) {
    if (existing.user_wallet !== a.wallet) return { ok: false, error: "That request id is already in use." };
    return { ok: true, run: existing as Run };
  }

  const s = await getService(a.serviceId);
  if (!s || !canUse(s, a.wallet)) return { ok: false, error: "This service isn’t available." };
  const action = actionOf(s, a.actionKey);
  if (!action) return { ok: false, error: "That action doesn’t exist." };
  const parsed = readInputs(action.inputs, a.rawInput);
  if (!parsed.ok) return parsed;

  const { data: created, error } = await db()
    .from("runs")
    .insert({
      user_wallet: a.wallet,
      service_id: s.id,
      action_key: action.key,
      input: parsed.input,
      idempotency_key: a.idempotencyKey,
      workflow_run_id: a.workflowRunId ?? null,
      step: a.step ?? null,
    })
    .select(R_COLS)
    .single();
  if (error) {
    // A double click can race past the check above; the unique key stops the second insert.
    const { data: again } = await db().from("runs").select(R_COLS).eq("idempotency_key", a.idempotencyKey).maybeSingle();
    if (again) return { ok: true, run: again as Run };
    throw dbError(error);
  }
  const run = created as Run;
  const { result, log: l } = await runPhase(action, "prepare", await context(s, run));
  await log(s, action, run.id, "prepare", l);
  return { ok: true, run: await apply(run.id, result) };
}

/** The wallet signed the provider's transaction: hand it back to the provider. */
export async function submitSigned(runId: string, wallet: string, signedXdr: string): Promise<{ ok: true; run: Run } | Fail> {
  const run = await getRun(runId, wallet);
  if (!run) return { ok: false, error: "Run not found." };
  if (run.phase !== "awaiting_signature") return { ok: true, run };
  if (typeof signedXdr !== "string" || signedXdr.length < 20 || signedXdr.length > 200_000) return { ok: false, error: "That signed transaction looks wrong." };
  const s = await getService(run.service_id);
  const action = s && actionOf(s, run.action_key);
  if (!s || !action) return { ok: false, error: "This service changed. Start again." };
  if (action.connector.type === "hosted") return { ok: false, error: "This action doesn’t take a signature." };
  const { result, log: l } = await runPhase(action, "submit", await context(s, run, { signedXdr }));
  await log(s, action, run.id, "submit", l);
  return { ok: true, run: await apply(run.id, result) };
}

/** Hosted providers: the person finished on the provider's page and pasted back what they got. */
export async function returnFromProvider(runId: string, wallet: string, pasted: string): Promise<{ ok: true; run: Run } | Fail> {
  const run = await getRun(runId, wallet);
  if (!run) return { ok: false, error: "Run not found." };
  const s = await getService(run.service_id);
  const action = s && actionOf(s, run.action_key);
  if (!s || !action || action.connector.type !== "hosted") return { ok: false, error: "This action doesn’t take a link." };
  const reference = referenceFrom(action.connector, String(pasted ?? "").slice(0, 2000));
  if (!reference) return { ok: false, error: "We couldn’t find a reference in that. Paste the link or id you got." };
  await db().from("runs").update({ reference, updated_at: new Date().toISOString() }).eq("id", run.id);
  const { result, log: l } = await runPhase(action, "status", await context(s, { ...run, reference }));
  await log(s, action, run.id, "status", l);
  return { ok: true, run: await apply(run.id, result.kind === "done" && result.status === "failed" && !l.ok ? { ...result, status: "unknown" } : result) };
}

/** Ask the provider where things stand now. */
export async function refreshRun(runId: string, wallet: string): Promise<{ ok: true; run: Run } | Fail> {
  const run = await getRun(runId, wallet);
  if (!run) return { ok: false, error: "Run not found." };
  if (!run.reference) return { ok: true, run };
  const s = await getService(run.service_id);
  const action = s && actionOf(s, run.action_key);
  if (!s || !action) return { ok: false, error: "This service changed." };
  const c = action.connector;
  const hasStatus = c.type === "rest" ? Boolean(c.status) : c.type === "mcp" ? Boolean(c.tools.status) : Boolean(c.sorobanStatus);
  if (!hasStatus) return { ok: true, run };
  const { result, log: l } = await runPhase(action, "status", await context(s, run));
  await log(s, action, run.id, "status", l);
  // A failed status check isn't a failed action: keep the last known status.
  if (!l.ok) return { ok: false, error: result.kind === "done" ? result.note ?? "Couldn’t check the status." : "Couldn’t check the status." };
  return { ok: true, run: await apply(run.id, result) };
}

export async function listRuns(wallet: string, limit = 50): Promise<(Run & { service: { name: string; provider: string } | null })[]> {
  const { data, error } = await db()
    .from("runs")
    .select(`${R_COLS}, services(definition, providers(name))`)
    .eq("user_wallet", wallet)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw dbError(error);
  return (data ?? []).map((r) => {
    const sv = (r as unknown as { services: { definition: { name?: string }; providers: { name: string } } | null }).services;
    return { ...(r as unknown as Run), service: sv ? { name: sv.definition?.name ?? "Service", provider: sv.providers?.name ?? "" } : null };
  });
}
