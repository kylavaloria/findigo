import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { CategoryIcon, ExternalIcon } from "@/components/icons";
import { currentWallet } from "@/lib/auth";
import { canUse, getServiceBySlugs } from "@/lib/registry";

type Params = { params: Promise<{ provider: string; service: string }> };

const HOW: Record<string, string> = {
  rest: "Connected through the provider’s REST API",
  mcp: "Connected through the provider’s MCP server",
  hosted: "Opens the provider’s own page, then reads the result back",
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { provider, service } = await params;
  const s = await getServiceBySlugs(provider, service);
  return { title: s ? `${s.definition.name} by ${s.provider.name}` : "Service" };
}

export default async function ServicePage({ params }: Params) {
  const { provider, service } = await params;
  const [s, wallet] = await Promise.all([getServiceBySlugs(provider, service), currentWallet()]);
  if (!s || !canUse(s, wallet)) notFound();
  const d = s.definition;
  const here = `/services/${s.provider.slug}/${s.slug}`;
  const preview = s.provider.status !== "approved" || !s.enabled;

  return (
    <>
      <SiteHeader current="discover" />
      <main className="wrap stack" style={{ padding: "32px 20px 60px", "--gap": "24px" } as React.CSSProperties}>
        <Link href="/">← All services</Link>
        {preview && (
          <p className="note note-amber">
            <span>
              <strong>Preview.</strong> Only you can see this until it’s approved{!s.enabled ? " and turned on" : ""}. Use it to test your connector.
            </span>
          </p>
        )}
        <section className="card row" style={{ alignItems: "flex-start", "--gap": "18px" } as React.CSSProperties}>
          <span className="icon-tile" style={{ width: 60, height: 60 }}>
            <CategoryIcon category={d.category} size={28} />
          </span>
          <div className="stack" style={{ "--gap": "8px", flex: "1 1 300px" } as React.CSSProperties}>
            <div className="row">
              <span className="pill">{d.category}</span>
              {s.provider.kind === "first_party" ? <span className="pill pill-indigo">Run by Findigo</span> : <span className="pill pill-green">Partner app</span>}
            </div>
            <h1 style={{ fontSize: 32 }}>{d.name}</h1>
            <p className="muted">
              by <strong>{s.provider.name}</strong>
              {s.provider.website && (
                <>
                  {" · "}
                  <a href={s.provider.website} target="_blank" rel="noopener noreferrer">
                    Website <ExternalIcon size={13} />
                  </a>
                </>
              )}
            </p>
            <p>{d.description || d.summary}</p>
          </div>
        </section>

        {d.actions.map((a) => (
          <section key={a.key} className="card stack" aria-labelledby={`a-${a.key}`}>
            <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
              <h2 id={`a-${a.key}`} style={{ fontSize: 22 }}>
                {a.name}
              </h2>
              {a.description && <p className="muted">{a.description}</p>}
              <p className="help">{HOW[a.connector.type]}</p>
            </div>
            {wallet ? (
              <ActionForm
                serviceId={s.id}
                actionKey={a.key}
                fields={a.inputs}
                wallet={wallet}
                providerName={s.provider.name}
                returnLabel={a.connector.type === "hosted" ? a.connector.returnLabel : undefined}
                back={here}
                cta={a.connector.type === "hosted" ? `Continue to ${s.provider.name}` : a.name}
              />
            ) : (
              <Link className="btn btn-primary" style={{ alignSelf: "flex-start" }} href={`/sign-in?next=${encodeURIComponent(here)}`}>
                Sign in to use this
              </Link>
            )}
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
