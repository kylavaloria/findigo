import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile";
import { SiteHeader } from "@/components/SiteHeader";
import { currentWallet } from "@/lib/auth";
import { safeNext, shortAddress } from "@/lib/format";
import { getProfile } from "@/lib/profiles";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const to = safeNext(next) ?? "/";
  const wallet = await currentWallet();
  if (!wallet) redirect(`/sign-in?next=${encodeURIComponent(`/welcome?next=${to}`)}`);
  if (await getProfile(wallet)) redirect(to);
  return (
    <>
      <SiteHeader />
      <main className="wrap" style={{ padding: "56px 20px" }}>
        <section className="card stack" style={{ maxWidth: 480, margin: "0 auto", padding: 28 }}>
          <div>
            <h1 style={{ fontSize: 28 }}>Welcome to Findigo</h1>
            <p className="muted">
              You’re signed in with <span className="mono">{shortAddress(wallet)}</span>. Add a name and username so apps and other people know who you are.
            </p>
          </div>
          <ProfileForm next={to} />
        </section>
      </main>
    </>
  );
}
