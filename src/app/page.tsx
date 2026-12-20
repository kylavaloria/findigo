import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { ArrowRight, CategoryIcon, SearchIcon } from "@/components/icons";
import { BRAND } from "@/lib/brand";
import { listPublicServices } from "@/lib/registry";
import { CATEGORIES } from "@/lib/service-contract";
import { xlmPrice } from "@/lib/stellar";
import { WORKFLOWS } from "@/lib/workflows";

export const dynamic = "force-dynamic";

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = "", category = "" } = await searchParams;
  const [services, price] = await Promise.all([listPublicServices(), xlmPrice()]);
  const needle = q.trim().toLowerCase();
  const shown = services.filter((s) => {
    const d = s.definition;
    const text = `${d.name} ${d.summary} ${d.description} ${s.provider.name} ${d.actions.map((a) => a.name).join(" ")}`.toLowerCase();
    return (!needle || text.includes(needle)) && (!category || d.category === category);
  });
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, services.filter((s) => s.definition.category === c).length]));
  const providerCount = new Set(services.map((s) => s.provider.id)).size;

  return (
    <>
      <SiteHeader current="discover" />
      <section className="hero">
        <div className="wrap stack" style={{ "--gap": "18px" } as React.CSSProperties}>
          <span className="pill pill-amber" style={{ alignSelf: "flex-start" }}>
            {providerCount} {providerCount === 1 ? "app" : "apps"} · {services.length} services
          </span>
          <h1>
            Everyday services from Stellar apps, <em>in one place.</em>
          </h1>
          <p>Sign agreements, hold deposits in escrow and send payments, each by the app that does it best, without hopping between apps.</p>
          <form className="search" action="/" role="search">
            <label htmlFor="q" className="visually-hidden">
              Search services
            </label>
            <input id="q" name="q" defaultValue={q} placeholder="What do you need? e.g. sign a lease, pay rent" />
            {category && <input type="hidden" name="category" value={category} />}
            <button className="btn btn-primary" type="submit">
              <SearchIcon /> Search
            </button>
          </form>
          {price && (
            <p style={{ fontSize: 14, color: "#bdb9f5" }}>
              1 XLM ≈ ${price.usd.toFixed(4)}
              {price.php ? ` · ₱${price.php.toFixed(2)}` : ""} · price from the Reflector oracle
            </p>
          )}
        </div>
      </section>

      <main className="wrap">
        <section className="section">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>Get it done in one go</h2>
            <Link href="/tasks">All tasks</Link>
          </div>
          <div className="grid">
            {WORKFLOWS.map((w) => (
              <Link key={w.key} href={`/tasks/${w.key}`} className="card card-link stack" style={{ "--gap": "10px" } as React.CSSProperties}>
                <span className="pill pill-indigo" style={{ alignSelf: "flex-start" }}>
                  {w.steps.length} steps · {new Set(w.steps.map((s) => s.provider)).size} apps
                </span>
                <h3 style={{ fontSize: 21 }}>{w.title}</h3>
                <p className="muted">{w.summary}</p>
                <span className="row" style={{ color: "var(--indigo)", fontWeight: 600 }}>
                  Start <ArrowRight />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <h2>Browse services</h2>
          <nav className="chips" aria-label="Categories" style={{ marginBottom: 18 }}>
            <Link className="chip" href={q ? `/?q=${encodeURIComponent(q)}` : "/"} aria-current={!category ? "true" : undefined}>
              All
            </Link>
            {CATEGORIES.filter((c) => counts[c] > 0).map((c) => (
              <Link
                key={c}
                className="chip"
                href={`/?category=${encodeURIComponent(c)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                aria-current={category === c ? "true" : undefined}
              >
                <CategoryIcon category={c} size={16} /> {c}
              </Link>
            ))}
          </nav>
          {shown.length === 0 ? (
            <p className="card muted" style={{ textAlign: "center" }}>
              Nothing matches{needle ? ` “${q}”` : ""} yet. <Link href="/">Show everything</Link>
            </p>
          ) : (
            <div className="grid">
              {shown.map((s) => (
                <Link key={s.id} href={`/services/${s.provider.slug}/${s.slug}`} className="card card-link stack" style={{ "--gap": "12px" } as React.CSSProperties}>
                  <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                    <span className="icon-tile">
                      <CategoryIcon category={s.definition.category} />
                    </span>
                    <span className="pill">{s.definition.category}</span>
                  </div>
                  <div>
                    <h3 style={{ fontSize: 19 }}>{s.definition.name}</h3>
                    <p className="help">by {s.provider.name}</p>
                  </div>
                  <p className="muted" style={{ fontSize: 15 }}>
                    {s.definition.summary}
                  </p>
                  <div className="chips">
                    {s.definition.actions.map((a) => (
                      <span key={a.key} className="pill pill-indigo">
                        {a.name}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="section card" style={{ marginBottom: 40, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
          <div className="stack" style={{ "--gap": "6px", flex: "1 1 320px" } as React.CSSProperties}>
            <h2 style={{ margin: 0, fontSize: 22 }}>Built a Stellar app?</h2>
            <p className="muted">
              List it on {BRAND.name} without rebuilding anything: connect your REST API, MCP server or just your web page with one service contract.
            </p>
          </div>
          <Link className="btn btn-amber" href="/developers">
            List your app <ArrowRight />
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
