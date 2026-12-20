import "server-only";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
  fill,
  normalizeStatus,
  pick,
  type Action,
  type ActionResult,
  type Connector,
  type TemplateContext,
} from "./service-contract";
import { sorobanRead, toScVal } from "./stellar";

/**
 * The connector framework: turns any action's prepare / submit / status into
 * the same ActionResult, whichever way the provider is reached.
 */

export type Phase = "prepare" | "submit" | "status";

export type CallLog = { ok: boolean; httpStatus?: number; durationMs: number; error?: string };

const TIMEOUT_MS = 20_000;

/** https://self/... → this deployment (used by Findigo's own first-party services). */
export function resolveSelf(raw: string): string {
  const u = new URL(raw);
  if (u.hostname !== "self") return raw;
  const base = (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  if (!base) throw new ConnectorError("APP_URL isn’t set, so Findigo can’t reach its own services.");
  return `${base}${u.pathname}${u.search}`;
}

/** Providers are reached only over https on public hosts (no localhost or private networks). */
export function publicUrlProblem(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "That isn’t a valid link.";
  }
  if (u.protocol !== "https:") return "Provider links must use https.";
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return "Provider links must be public.";
  if (/^(10|127|0)\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^169\.254\./.test(h)) return "Provider links must be public.";
  if (h.includes(":") ) return "Use a host name, not an IP address.";
  return null;
}

class ConnectorError extends Error {
  constructor(
    message: string,
    public httpStatus?: number,
  ) {
    super(message);
  }
}

// ---------- REST ----------

async function restCall(c: Extract<Connector, { type: "rest" }>, phase: Phase, ctx: TemplateContext): Promise<{ body: unknown; status: number; call: NonNullable<(typeof c)[Phase]> }> {
  const call = c[phase];
  if (!call) throw new ConnectorError(`This action has no ${phase} step.`);
  const baseUrl = resolveSelf(c.baseUrl);
  const bad = publicUrlProblem(baseUrl);
  if (bad) throw new ConnectorError(bad);
  const path = String(fill(call.path, ctx));
  const url = new URL(path.replace(/^\//, ""), baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  if (url.origin !== new URL(baseUrl).origin) throw new ConnectorError("The provider path left its own website.");
  const headers: Record<string, string> = { accept: "application/json" };
  if (c.authHeader && ctx.secret?.apiKey) headers[c.authHeader] = ctx.secret.apiKey;
  let body: string | undefined;
  if (call.method !== "GET" && call.body) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(fill(call.body, ctx));
  }
  const res = await fetch(url, { method: call.method, headers, body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const text = await res.text();
  let json: unknown = text;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // not JSON; keep the text
  }
  if (!res.ok) {
    const msg = (json as { message?: unknown } | null)?.message;
    throw new ConnectorError(`Provider answered ${res.status}${msg ? `: ${Array.isArray(msg) ? msg.join("; ") : String(msg)}` : ""}`, res.status);
  }
  return { body: json, status: res.status, call };
}

async function viaRest(c: Extract<Connector, { type: "rest" }>, phase: Phase, ctx: TemplateContext): Promise<ActionResult> {
  const { body, call } = await restCall(c, phase, ctx);
  const xdrValue = pick(body, call.xdrPath);
  const reference = (pick(body, call.referencePath) as string | undefined) ?? ctx.reference;
  if (phase === "prepare" && typeof xdrValue === "string" && xdrValue) {
    return { kind: "needs_signature", xdr: xdrValue, reference, data: body };
  }
  const statusRaw = pick(body, call.statusPath);
  return {
    kind: "done",
    status: call.statusPath ? normalizeStatus(statusRaw) : "succeeded",
    reference: reference ? String(reference) : undefined,
    txHash: (pick(body, call.txHashPath) as string | undefined) ?? undefined,
    data: body,
  };
}

// ---------- MCP ----------

async function viaMcp(c: Extract<Connector, { type: "mcp" }>, phase: Phase, ctx: TemplateContext): Promise<ActionResult> {
  const tool = c.tools[phase];
  if (!tool) throw new ConnectorError(`This action has no ${phase} tool.`);
  const target = resolveSelf(c.url);
  const bad = publicUrlProblem(target);
  if (bad) throw new ConnectorError(bad);
  const headers: Record<string, string> = {};
  if (c.authHeader && ctx.secret?.apiKey) headers[c.authHeader] = ctx.secret.apiKey;
  const client = new Client({ name: "findigo-platform", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(target), { requestInit: { headers } });
  try {
    await client.connect(transport);
    const args = (fill(c.args?.[phase] ?? {}, ctx) ?? {}) as Record<string, unknown>;
    const res = await client.callTool({ name: tool, arguments: args }, undefined, { timeout: TIMEOUT_MS });
    const text = (res.content as { type: string; text?: string }[] | undefined)?.find((p) => p.type === "text")?.text;
    if (res.isError) throw new ConnectorError(text || "The provider's tool reported an error.");
    // Tools return the service contract's result shape: { xdr?, reference?, status?, txHash?, note? }.
    let out = res.structuredContent as Record<string, unknown> | undefined;
    if (!out && text) {
      try {
        out = JSON.parse(text);
      } catch {
        out = { note: text };
      }
    }
    out ??= {};
    const reference = (out.reference as string | undefined) ?? ctx.reference;
    if (phase === "prepare" && typeof out.xdr === "string") {
      return { kind: "needs_signature", xdr: out.xdr, reference, note: out.note as string | undefined, data: out };
    }
    return {
      kind: "done",
      status: out.status ? normalizeStatus(out.status) : "succeeded",
      reference,
      txHash: out.txHash as string | undefined,
      note: out.note as string | undefined,
      data: out,
    };
  } finally {
    await client.close().catch(() => {});
  }
}

// ---------- hosted page (+ optional on-chain status) ----------

export function referenceFrom(c: Extract<Connector, { type: "hosted" }>, pasted: string): string | null {
  const text = pasted.trim();
  if (!text) return null;
  if (!c.referencePattern) return text.slice(0, 300);
  try {
    const m = text.match(new RegExp(c.referencePattern, "i"));
    return m ? (m[1] ?? m[0]) : null;
  } catch {
    return null;
  }
}

async function viaHosted(c: Extract<Connector, { type: "hosted" }>, phase: Phase, ctx: TemplateContext): Promise<ActionResult> {
  if (phase === "prepare") {
    return { kind: "open_page", url: String(fill(c.url, ctx)), note: c.returnLabel };
  }
  if (!ctx.reference) return { kind: "done", status: "pending", note: c.returnLabel };
  if (!c.sorobanStatus) return { kind: "done", status: "unknown", reference: ctx.reference };
  const s = c.sorobanStatus;
  const value = await sorobanRead(
    s.contractId,
    s.fn,
    s.args.map((a) => toScVal({ type: a.type, value: String(fill(a.value, ctx) ?? "") })),
  );
  let raw = pick(value, s.statusPath);
  if (Array.isArray(raw)) raw = raw[0]; // Soroban enums come back as ["Completed"]
  const mapped = s.statusMap?.[String(raw)];
  return { kind: "done", status: mapped ?? normalizeStatus(raw), reference: ctx.reference, data: value };
}

/** Run one phase of an action. Never throws: errors come back as a failed result plus a log entry. */
export async function runPhase(action: Action, phase: Phase, ctx: TemplateContext): Promise<{ result: ActionResult; log: CallLog }> {
  const started = Date.now();
  try {
    const c = action.connector;
    const result = c.type === "rest" ? await viaRest(c, phase, ctx) : c.type === "mcp" ? await viaMcp(c, phase, ctx) : await viaHosted(c, phase, ctx);
    return { result, log: { ok: true, durationMs: Date.now() - started } };
  } catch (e) {
    const message =
      e instanceof ConnectorError
        ? e.message
        : e instanceof Error && e.name === "TimeoutError"
          ? "The provider took too long to answer."
          : e instanceof Error
            ? e.message.slice(0, 300)
            : "The provider couldn’t be reached.";
    return {
      result: { kind: "done", status: "failed", note: message },
      log: { ok: false, httpStatus: e instanceof ConnectorError ? e.httpStatus : undefined, durationMs: Date.now() - started, error: message },
    };
  }
}
