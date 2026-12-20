"use client";

import { CavosProvider, useCavos } from "@cavos/kit/react";
import type { CavosStellar } from "@cavos/kit";
import { useEffect, useState } from "react";
import { CAVOS_APP_ID, CAVOS_APP_SALT, setCavos } from "@/lib/cavos-store";
import { publicEnv } from "@/lib/env";

function Bridge() {
  const c = useCavos();
  const w = c.wallet?.chain === "stellar" ? (c.wallet as CavosStellar) : null;
  // The wallet's status changes by mutation (e.g. after create()), so listen for it.
  const [, setTick] = useState(0);
  useEffect(() => (w ? w.onStatusChange(() => setTick((t) => t + 1)) : undefined), [w]);
  useEffect(() => {
    setCavos({
      isAuthenticated: c.isAuthenticated,
      isLoading: c.isLoading,
      authError: c.authError,
      userName: c.user?.name ?? null,
      wallet: w,
      status: w ? w.status : null,
      openModal: c.openModal,
      authorizeDevice: c.authorizeDevice,
      logout: c.logout,
    });
  });
  useEffect(() => () => setCavos(null), []);
  return null;
}

export default function CavosMount() {
  return (
    <CavosProvider
      config={{
        appId: CAVOS_APP_ID,
        chains: ["stellar"],
        defaultChain: "stellar",
        network: publicEnv.network === "mainnet" ? "mainnet" : "testnet",
        appSalt: CAVOS_APP_SALT,
        socialRecovery: true,
        deviceApproval: "enclave",
      }}
      modal={{ appName: "Findigo", providers: ["google", "email"], primaryColor: "#4b3fd8", radius: 14 }}
    >
      <Bridge />
    </CavosProvider>
  );
}
