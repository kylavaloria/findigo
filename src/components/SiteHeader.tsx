import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { CATEGORIES } from "@/lib/categories";
import { shortAddress } from "@/lib/format";
import { getProfile } from "@/lib/profiles";
import { getSession } from "@/lib/session";
import { Lockup } from "./brand-mark";
import { SearchIcon } from "./icons";
import { AccountMenu } from "./profile";

const NEWS = ["Pay Stellar apps directly from your wallet", "Services can hold your payment in escrow", "Sign in with Google or email", "Try it free with test XLM"];

export async function SiteHeader({ current }: { current?: "discover" | "start" | "me" | "developers" | "admin" }) {
  const wallet = (await getSession())?.wallet ?? null;
  const profile = await getProfile(wallet);
  const links: [typeof current, string, string][] = [
    ["discover", "/", "Discover"],
    ["start", "/start", "New to web3?"],
    ["developers", "/developers", "For developers"],
  ];
  if (isAdmin(wallet)) links.push(["admin", "/admin", "Admin"]);
  return (
    <>
      <div className="news" role="note" aria-label="About Findigo">
        <div className="news-track" aria-hidden>
          {[0, 1].map((k) => (
            <span key={k} className="news-run">
              {NEWS.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </span>
          ))}
        </div>
        <span className="visually-hidden">{NEWS.join(". ")}.</span>
      </div>
      <header className="site-header">
        <Link href="/" className="logo" aria-label={`${BRAND.name} home`}>
          <Lockup />
        </Link>
        <nav className="nav" aria-label="Main">
          {links.map(([key, href, label]) => (
            <Link key={href} href={href} aria-current={key === current ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-end">
          <Link href="/search" className="icon-link" aria-label="Search">
            <SearchIcon size={19} />
          </Link>
          {wallet ? (
            <AccountMenu wallet={wallet} short={shortAddress(wallet)} name={profile?.name} username={profile?.username} />
          ) : (
            <Link className="btn btn-primary btn-sm" href="/sign-in">
              Sign in
            </Link>
          )}
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="stack" style={{ "--gap": "12px", maxWidth: 320 } as React.CSSProperties}>
          <Link href="/" className="logo logo-light" aria-label={`${BRAND.name} home`}>
            <Lockup size={30} />
          </Link>
          <p>Products and services from apps built on Stellar, in one place. One account, one wallet, receipts anyone can check.</p>
        </div>
        <nav className="footer-cols" aria-label="Footer">
          <div>
            <h2>Discover</h2>
            {CATEGORIES.slice(0, 5).map((c) => (
              <Link key={c.slug} href={`/c/${c.slug}`}>
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <h2>Help</h2>
            <Link href="/start">New to web3?</Link>
            <Link href="/me">My Profile</Link>
            <Link href="/search">Search</Link>
          </div>
          <div>
            <h2>Developers</h2>
            <Link href="/developers">List your app</Link>
            <Link href="/developers/docs">Developer docs</Link>
          </div>
        </nav>
        <p className="footer-note">Runs on the Stellar test network. Nothing here costs real money yet.</p>
      </div>
      <div className="footer-side">
        <p className="footer-big">Built something on Stellar? Get it found.</p>
        <Link className="btn btn-light" href="/developers">
          List your app
        </Link>
      </div>
    </footer>
  );
}
