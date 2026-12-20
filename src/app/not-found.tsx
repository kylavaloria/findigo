import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="wrap stack" style={{ padding: "80px 20px", alignItems: "center", textAlign: "center" }}>
        <h1 style={{ fontSize: 34 }}>Nothing here</h1>
        <p className="muted">This page doesn’t exist, or you don’t have access to it.</p>
        <Link className="btn btn-primary" href="/">
          Back to Discover
        </Link>
      </main>
    </>
  );
}
