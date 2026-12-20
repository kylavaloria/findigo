import "server-only";
import { decrypt } from "./secrets";
import { serviceDefinitionSchema, type ServiceDefinition } from "./service-contract";
import { db, dbError } from "./supabase";

export type ProviderStatus = "pending" | "approved" | "rejected" | "suspended";

export type Provider = {
  id: string;
  slug: string;
  name: string;
  description: string;
  website: string | null;
  owner_wallet: string | null;
  status: ProviderStatus;
  review_note: string | null;
  kind: "partner" | "first_party";
  created_at: string;
  updated_at: string;
};

export type Service = {
  id: string;
  provider_id: string;
  slug: string;
  definition: ServiceDefinition;
  enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type ServiceWithProvider = Service & { provider: Provider };

const P_COLS = "id, slug, name, description, website, owner_wallet, status, review_note, kind, created_at, updated_at";
const S_COLS = "id, provider_id, slug, definition, enabled, created_at, updated_at";

/** Stored definitions are re-checked on read, so a bad edit can't break pages. */
function parseService(row: Record<string, unknown>): Service | null {
  const def = serviceDefinitionSchema.safeParse(row.definition);
  if (!def.success) return null;
  return { ...(row as unknown as Service), definition: def.data };
}

/** Services people can use: enabled, from approved providers. */
export async function listPublicServices(): Promise<ServiceWithProvider[]> {
  const { data, error } = await db()
    .from("services")
    .select(`${S_COLS}, provider:providers!inner(${P_COLS})`)
    .eq("enabled", true)
    .eq("provider.status", "approved")
    .order("created_at");
  if (error) throw dbError(error);
  return (data ?? [])
    .map((r) => {
      const s = parseService(r);
      return s ? ({ ...s, provider: (r as unknown as { provider: Provider }).provider } as ServiceWithProvider) : null;
    })
    .filter(Boolean) as ServiceWithProvider[];
}

export async function getProviderBySlug(slug: string): Promise<Provider | null> {
  const { data } = await db().from("providers").select(P_COLS).eq("slug", slug).maybeSingle();
  return (data as Provider | null) ?? null;
}

export async function getProvider(id: string): Promise<Provider | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("providers").select(P_COLS).eq("id", id).maybeSingle();
  return (data as Provider | null) ?? null;
}

export async function listProviders(filter: { owner?: string } = {}): Promise<Provider[]> {
  let q = db().from("providers").select(P_COLS).order("created_at", { ascending: false });
  if (filter.owner) q = q.eq("owner_wallet", filter.owner);
  const { data, error } = await q;
  if (error) throw dbError(error);
  return (data ?? []) as Provider[];
}

export async function listServicesOf(providerId: string): Promise<{ row: Record<string, unknown>; service: Service | null }[]> {
  const { data, error } = await db().from("services").select(S_COLS).eq("provider_id", providerId).order("created_at");
  if (error) throw dbError(error);
  return (data ?? []).map((row) => ({ row, service: parseService(row) }));
}

export async function getService(id: string): Promise<ServiceWithProvider | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("services").select(`${S_COLS}, provider:providers!inner(${P_COLS})`).eq("id", id).maybeSingle();
  if (!data) return null;
  const s = parseService(data);
  return s ? { ...s, provider: (data as unknown as { provider: Provider }).provider } : null;
}

export async function getServiceBySlugs(providerSlug: string, serviceSlug: string): Promise<ServiceWithProvider | null> {
  const p = await getProviderBySlug(providerSlug);
  if (!p) return null;
  const { data } = await db().from("services").select(S_COLS).eq("provider_id", p.id).eq("slug", serviceSlug).maybeSingle();
  if (!data) return null;
  const s = parseService(data);
  return s ? { ...s, provider: p } : null;
}

/** The provider's API keys, decrypted, for a connector call. */
export async function providerSecrets(providerId: string): Promise<Record<string, string>> {
  const { data } = await db().from("provider_secrets").select("name, value_enc").eq("provider_id", providerId);
  const out: Record<string, string> = {};
  for (const r of data ?? []) {
    try {
      out[r.name] = decrypt(r.value_enc);
    } catch {
      // a key saved with a different SECRETS_KEY can't be read; the provider must save it again
    }
  }
  return out;
}

export function canUse(s: ServiceWithProvider, wallet: string | null): boolean {
  if (s.enabled && s.provider.status === "approved") return true;
  // Owners can try their own services before approval (sandbox testing).
  return Boolean(wallet && s.provider.owner_wallet === wallet && s.provider.status !== "suspended");
}
