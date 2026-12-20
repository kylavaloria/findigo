import "server-only";
import { db } from "./supabase";

export type Health = { calls: number; ok: number; avgMs: number | null; lastError: string | null; lastAt: string | null };

export type LogRow = {
  id: number;
  provider_id: string | null;
  service_id: string | null;
  connector: string;
  phase: string;
  ok: boolean;
  http_status: number | null;
  duration_ms: number;
  error: string | null;
  created_at: string;
};

/** Connector health over the last day, per provider, from the call log. */
export async function healthByProvider(providerIds?: string[]): Promise<Record<string, Health>> {
  let q = db()
    .from("connector_logs")
    .select("provider_id, ok, duration_ms, error, created_at")
    .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString())
    .order("created_at", { ascending: false })
    .limit(2000);
  if (providerIds) q = q.in("provider_id", providerIds);
  const { data } = await q;
  const out: Record<string, Health> = {};
  for (const r of data ?? []) {
    if (!r.provider_id) continue;
    const h = (out[r.provider_id] ??= { calls: 0, ok: 0, avgMs: null, lastError: null, lastAt: null });
    h.calls++;
    if (r.ok) h.ok++;
    else h.lastError ??= r.error;
    h.lastAt ??= r.created_at;
    h.avgMs = Math.round(((h.avgMs ?? 0) * (h.calls - 1) + r.duration_ms) / h.calls);
  }
  return out;
}

export async function recentLogs(filter: { providerId?: string; errorsOnly?: boolean } = {}, limit = 25): Promise<LogRow[]> {
  let q = db()
    .from("connector_logs")
    .select("id, provider_id, service_id, connector, phase, ok, http_status, duration_ms, error, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (filter.providerId) q = q.eq("provider_id", filter.providerId);
  if (filter.errorsOnly) q = q.eq("ok", false);
  const { data } = await q;
  return (data ?? []) as LogRow[];
}
