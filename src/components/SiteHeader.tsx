import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { shortAddress } from "@/lib/format";
import { getProfile } from "@/lib/profiles";
import { getSession } from "@/lib/session";
import { Logo } from "./icons";
import { AccountMenu } from "./profile";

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
    <header className="site-header">
      <div className="wrap">
        <Link href="/" className="logo" aria-label={`${BRAND.name} home`}>
          <Logo /> {BRAND.name}
        </Link>
        <nav className="nav" aria-label="Main">
          {links.map(([key, href, label]) => (
            <Link key={href} href={href} aria-current={key === current ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        {wallet ? (
          <AccountMenu wallet={wallet} short={shortAddress(wallet)} name={profile?.name} username={profile?.username} />
        ) : (
          <Link className="btn btn-primary btn-sm" href="/sign-in">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap row" style={{ justifyContent: "space-between" }}>
        <span>
          {BRAND.name} · {BRAND.tagline}
        </span>
        <span>
          Runs on Stellar testnet · <Link href="/developers/docs">Developer docs</Link>
        </span>
      </div>
    </footer>
  );
}
