import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SignInCard } from "@/components/SignInCard";
import { safeNext } from "@/lib/format";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <SiteHeader />
      <main className="wrap" style={{ padding: "56px 20px" }}>
        <SignInCard next={safeNext(next)} />
      </main>
    </>
  );
}
