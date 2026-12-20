"use client";

import dynamic from "next/dynamic";
import { cavosEnabled } from "@/lib/cavos-store";

const CavosMount = dynamic(() => import("./CavosMount"), { ssr: false });

/** Loads Cavos (sign-in with Google or email, no wallet app) when it's configured. */
export function CavosLoader() {
  return cavosEnabled() ? <CavosMount /> : null;
}
