import { z } from "zod";

/**
 * The service contract: one shape every provider's capability is described in,
 * whatever way the provider is actually reached (REST, MCP or a hosted page).
 *
 * A provider publishes services. A service has actions. Each action declares
 * its inputs and how to reach it (its connector). The platform turns any
 * action into the same lifecycle:
 *
 *   prepare  → may return a Stellar transaction for the user's wallet to sign
 *   submit   → sends the signed transaction (when there is one)
 *   status   → reads where it stands, using the reference it returned
 *
 * Templates: strings may contain {{input.x}}, {{user.wallet}}, {{reference}},
 * {{signedXdr}}, {{run.id}}, {{secret.x}} and {{config.x}}. A provider URL on
 * the host "self" (https://self/...) means this Findigo deployment itself. Values are picked from JSON
 * responses with simple paths like "data.unsignedTransaction".
 */

export const CATEGORIES = ["Payments", "Agreements", "Escrow & Deposits", "Identity", "Savings", "Other"] as const;

const name = z.string().trim().min(1).max(80);
const text = z.string().trim().max(600);

export const fieldSchema = z.object({
  key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,40}$/, "Use letters, numbers and _ (start with a letter)."),
  label: name,
  type: z.enum(["text", "number", "address", "url", "textarea"]),
  required: z.boolean().default(true),
  placeholder: z.string().max(120).optional(),
  help: z.string().max(200).optional(),
});
export type Field = z.infer<typeof fieldSchema>;

const jsonTemplate = z.record(z.string(), z.unknown());

const httpCall = z.object({
  method: z.enum(["GET", "POST", "PUT", "PATCH"]).default("POST"),
  path: z.string().min(1).max(300),
  body: jsonTemplate.optional(),
  /** Where the unsigned transaction is in the response (prepare only). */
  xdrPath: z.string().max(120).optional(),
  /** Where the provider's reference for this action is in the response. */
  referencePath: z.string().max(120).optional(),
  /** Where a status word is in the response. */
  statusPath: z.string().max(120).optional(),
  /** Where a Stellar transaction hash is in the response. */
  txHashPath: z.string().max(120).optional(),
});

export const restConnectorSchema = z.object({
  type: z.literal("rest"),
  baseUrl: z.url(),
  /** Header carrying the provider's API key, e.g. "x-api-key". The value is stored encrypted, never in the contract. */
  authHeader: z.string().max(60).optional(),
  prepare: httpCall,
  submit: httpCall.optional(),
  status: httpCall.optional(),
});

export const mcpConnectorSchema = z.object({
  type: z.literal("mcp"),
  /** Streamable HTTP endpoint of the provider's MCP server. */
  url: z.url(),
  authHeader: z.string().max(60).optional(),
  tools: z.object({
    prepare: z.string().min(1).max(80),
    submit: z.string().max(80).optional(),
    status: z.string().max(80).optional(),
  }),
  /** Arguments for each tool, as templates. */
  args: z
    .object({ prepare: jsonTemplate.optional(), submit: jsonTemplate.optional(), status: jsonTemplate.optional() })
    .default({}),
});

/** For apps without an API: open their page, then read the result back (optionally from a Soroban contract). */
export const hostedConnectorSchema = z.object({
  type: z.literal("hosted"),
  url: z.url(),
  /** What the user brings back after finishing on the provider's page. */
  returnLabel: z.string().max(120).default("Paste the reference or link you got"),
  /** Pulls the reference out of what the user pasted (regex with one group). */
  referencePattern: z.string().max(200).optional(),
  /** Optional on-chain status read: a read-only Soroban contract call. */
  sorobanStatus: z
    .object({
      contractId: z.string().regex(/^C[A-Z2-7]{55}$/),
      fn: z.string().min(1).max(60),
      /** Argument types for the call; values are templates. */
      args: z.array(z.object({ type: z.enum(["bytes32", "address", "symbol", "u32", "string"]), value: z.string() })),
      statusPath: z.string().max(120).optional(),
      /** For contracts that return numbers or their own words: { "1": "succeeded" }. */
      statusMap: z.record(z.string(), z.enum(["pending", "succeeded", "failed", "unknown"])).optional(),
    })
    .optional(),
});

export const connectorSchema = z.discriminatedUnion("type", [restConnectorSchema, mcpConnectorSchema, hostedConnectorSchema]);
export type Connector = z.infer<typeof connectorSchema>;

export const actionSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/, "Lowercase letters, numbers and _."),
  name,
  description: text.default(""),
  inputs: z.array(fieldSchema).max(12).default([]),
  connector: connectorSchema,
});
export type Action = z.infer<typeof actionSchema>;

export const serviceDefinitionSchema = z.object({
  name,
  category: z.enum(CATEGORIES),
  summary: z.string().trim().min(1).max(160),
  description: text.default(""),
  /** Fixed values the templates can use as {{config.x}} (e.g. an asset issuer). */
  config: z.record(z.string(), z.unknown()).default({}),
  actions: z.array(actionSchema).min(1).max(8),
});
export type ServiceDefinition = z.infer<typeof serviceDefinitionSchema>;

/** What every connector call comes back as, so the app can show any provider the same way. */
export type ActionResult =
  | { kind: "needs_signature"; xdr: string; reference?: string; note?: string; data?: unknown }
  | { kind: "open_page"; url: string; note?: string }
  | { kind: "done"; status: RunStatus; reference?: string; txHash?: string; data?: unknown; note?: string };

export const RUN_STATUSES = ["pending", "succeeded", "failed", "unknown"] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

/** Map a provider's own status word onto the four the platform shows. */
export function normalizeStatus(raw: unknown): RunStatus {
  const s = String(raw ?? "").toLowerCase();
  if (!s) return "unknown";
  if (/(success|succeeded|completed|complete|done|confirmed|funded|released|signed|ok|true)/.test(s)) return "succeeded";
  if (/(fail|error|rejected|declined|cancel|expired|false)/.test(s)) return "failed";
  if (/(pending|processing|waiting|created|initialized|open|progress|submitted|not_found)/.test(s)) return "pending";
  return "unknown";
}

/** Read "a.b.0.c" out of a JSON value. */
export function pick(obj: unknown, path: string | undefined): unknown {
  if (!path) return undefined;
  let cur: unknown = obj;
  for (const part of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

export type TemplateContext = {
  input: Record<string, unknown>;
  user: { wallet: string };
  reference?: string;
  signedXdr?: string;
  secret?: Record<string, string>;
  config?: Record<string, unknown>;
  run?: { id: string };
};

const TOKEN = /\{\{\s*([a-zA-Z]+)(?:\.([a-zA-Z0-9_]+))?\s*\}\}/g;

function lookup(ctx: TemplateContext, root: string, key?: string): unknown {
  switch (root) {
    case "input":
      return key ? ctx.input[key] : undefined;
    case "user":
      return key === "wallet" ? ctx.user.wallet : undefined;
    case "reference":
      return ctx.reference;
    case "signedXdr":
      return ctx.signedXdr;
    case "secret":
      return key ? ctx.secret?.[key] : undefined;
    case "config":
      return key ? ctx.config?.[key] : undefined;
    case "run":
      return key === "id" ? ctx.run?.id : undefined;
    default:
      return undefined;
  }
}

/**
 * Fill templates. A string that is exactly one token keeps the value's type
 * (so {{input.amount}} can stay a number); otherwise tokens are joined as text.
 */
export function fill(value: unknown, ctx: TemplateContext): unknown {
  if (typeof value === "string") {
    const whole = value.match(/^\{\{\s*([a-zA-Z]+)(?:\.([a-zA-Z0-9_]+))?\s*\}\}$/);
    if (whole) return lookup(ctx, whole[1], whole[2]);
    return value.replace(TOKEN, (_m, root: string, key?: string) => {
      const v = lookup(ctx, root, key);
      return v === undefined || v === null ? "" : String(v);
    });
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, ctx));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, ctx)]));
  }
  return value;
}

/** Check user input against an action's fields and coerce numbers. */
export function readInputs(fields: Field[], raw: Record<string, unknown>): { ok: true; input: Record<string, unknown> } | { ok: false; error: string } {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = raw[f.key];
    const s = typeof v === "string" ? v.trim() : v;
    if (s === undefined || s === null || s === "") {
      if (f.required) return { ok: false, error: `${f.label} is required.` };
      continue;
    }
    if (f.type === "number") {
      const n = Number(s);
      if (!Number.isFinite(n) || n <= 0) return { ok: false, error: `${f.label} must be a number above 0.` };
      out[f.key] = n;
    } else if (f.type === "address") {
      if (typeof s !== "string" || !/^G[A-Z2-7]{55}$/.test(s)) return { ok: false, error: `${f.label} must be a Stellar address (G…).` };
      out[f.key] = s;
    } else if (f.type === "url") {
      try {
        out[f.key] = new URL(String(s)).toString();
      } catch {
        return { ok: false, error: `${f.label} must be a link.` };
      }
    } else {
      out[f.key] = String(s).slice(0, 2000);
    }
  }
  return { ok: true, input: out };
}
