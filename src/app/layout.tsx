import "@fontsource-variable/outfit";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import type { Metadata } from "next";
import { CavosLoader } from "@/components/CavosLoader";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: find Stellar apps and use them in one place`, template: `%s · ${BRAND.name}` },
  description: "Discover apps built on Stellar and buy their products and services with one account, one wallet and a receipt you can check on-chain.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <CavosLoader />
      </body>
    </html>
  );
}
