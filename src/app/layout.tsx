import "@fontsource-variable/outfit";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: everyday services from Stellar apps`, template: `%s · ${BRAND.name}` },
  description: "Find and use services from independent Stellar apps in one place: sign agreements, hold deposits in escrow, and send payments.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
