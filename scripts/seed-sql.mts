// Prints SQL that inserts (or updates) the launch catalogue. Run: node --experimental-strip-types scripts/seed-sql.mts
import { SEEDS } from "../src/lib/seed-definitions.ts";

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const out: string[] = [];
for (const { provider: p, services } of SEEDS) {
  out.push(
    `insert into public.providers (slug, name, description, website, status, kind) values (${q(p.slug)}, ${q(p.name)}, ${q(p.description)}, ${p.website ? q(p.website) : "null"}, 'approved', ${q(p.kind)})
on conflict (slug) do update set name = excluded.name, description = excluded.description, website = excluded.website, kind = excluded.kind;`,
  );
  for (const s of services) {
    out.push(
      `insert into public.services (provider_id, slug, definition) select id, ${q(s.slug)}, ${q(JSON.stringify(s.definition))}::jsonb from public.providers where slug = ${q(p.slug)}
on conflict (provider_id, slug) do update set definition = excluded.definition, updated_at = now();`,
    );
  }
}
console.log(out.join("\n\n"));
