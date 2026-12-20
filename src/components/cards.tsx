import Link from "next/link";
import { categoryName } from "@/lib/categories";
import { mediaUrl, xlm } from "@/lib/media";
import type { App, ListingWithApp, Stats } from "@/lib/catalog";
import { CategoryIcon } from "./icons";

export function AppLogo({ app, size = 44 }: { app: Pick<App, "name" | "logo_path" | "category">; size?: number }) {
  const url = mediaUrl(app.logo_path);
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: size / 3.2, objectFit: "cover", flex: "none", background: "var(--line-2)" }} />
  ) : (
    <span className="icon-tile" style={{ width: size, height: size, borderRadius: size / 3.2, fontWeight: 700, fontFamily: "var(--font-head)", fontSize: size / 2.4 }} aria-hidden>
      {app.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Stars({ rating, count }: { rating: number | null; count?: number }) {
  if (rating === null || rating === undefined) return null;
  return (
    <span className="help" style={{ color: "#8a5300", fontWeight: 600 }} aria-label={`Rated ${rating} out of 5${count ? ` from ${count} reviews` : ""}`}>
      ★ {rating.toFixed(1)}
      {count ? <span style={{ color: "var(--ink-3)", fontWeight: 500 }}> ({count})</span> : null}
    </span>
  );
}

export function ListingCard({ l, php, rating }: { l: ListingWithApp; php?: number | null; rating?: { rating: number; count: number } }) {
  const img = mediaUrl(l.image_paths[0]);
  return (
    <Link href={`/l/${l.id}`} className="card card-link listing-card">
      <div className="listing-img">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" />
        ) : (
          <span className="listing-img-empty">
            <CategoryIcon category={l.category} size={34} />
          </span>
        )}
        <span className="pill listing-kind">{l.kind === "service" ? "Service" : "Product"}</span>
        {l.escrow && <span className="pill pill-escrow listing-escrow">Escrow</span>}
      </div>
      <div className="stack" style={{ "--gap": "6px", padding: "14px 16px 16px" } as React.CSSProperties}>
        <h3 style={{ fontSize: 17, lineHeight: 1.25 }}>{l.title}</h3>
        <p className="help" style={{ minHeight: 20 }}>
          {l.app.name}
        </p>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span>
            <strong style={{ fontSize: 17 }}>{xlm(l.price_xlm)}</strong>
            {php ? <span className="help"> ≈ ₱{(l.price_xlm * php).toLocaleString("en-PH", { maximumFractionDigits: 0 })}</span> : null}
          </span>
          {rating && <Stars rating={rating.rating} count={rating.count} />}
        </div>
      </div>
    </Link>
  );
}

export function AppCard({ app, stats, recent }: { app: App; stats?: Stats; recent?: number }) {
  return (
    <Link href={`/apps/${app.slug}`} className="card card-link stack" style={{ "--gap": "12px" } as React.CSSProperties}>
      <div className="row" style={{ "--gap": "12px", flexWrap: "nowrap" } as React.CSSProperties}>
        <AppLogo app={app} />
        <div style={{ minWidth: 0 }}>
          <h3 style={{ fontSize: 18 }}>
            {app.name} <span className="verified" title="Reviewed by Findigo">✓</span>
          </h3>
          <p className="help">{categoryName(app.category)}</p>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 15 }}>
        {app.tagline || app.description.slice(0, 120)}
      </p>
      <div className="row help" style={{ "--gap": "14px" } as React.CSSProperties}>
        {recent ? <span>{recent} bought this week</span> : stats ? <span>{stats.purchases} purchases on Stellar</span> : null}
        {stats?.rating ? <Stars rating={stats.rating} count={stats.reviews} /> : null}
      </div>
    </Link>
  );
}
