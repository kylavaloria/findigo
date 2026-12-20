/** Escrow helpers that are safe anywhere (no secrets, no network). */

/** Circle's testnet USDC, the asset Trustless Work escrows hold here. */
export const USDC = {
  code: "USDC",
  issuer: process.env.NEXT_PUBLIC_STELLAR_NETWORK === "mainnet" ? "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN" : "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
};

/** USDC for an XLM price at a given XLM/USD rate, rounded up to the cent (min $0.01). */
export function usdcFor(priceXlm: number, usdPerXlm: number): number {
  const cents = Math.ceil(Number((priceXlm * usdPerXlm * 100).toFixed(6)));
  return Math.max(1, cents) / 100;
}

export function escrowEnabled(): boolean {
  return Boolean(process.env.TRUSTLESS_WORK_API_KEY);
}

export const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
