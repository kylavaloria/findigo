import { Networks } from "@stellar/stellar-sdk";

export const publicEnv = {
  network: (process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? "testnet") as "testnet" | "mainnet",
  rpcUrl: process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org",
  horizonUrl: process.env.NEXT_PUBLIC_HORIZON_URL ?? "https://horizon-testnet.stellar.org",
};

export const networkPassphrase = publicEnv.network === "mainnet" ? Networks.PUBLIC : Networks.TESTNET;

type ServerVar = "SUPABASE_URL" | "SUPABASE_SECRET_KEY" | "SESSION_SECRET" | "SECRETS_KEY";

/** Read a required server-side variable, failing loudly if it's missing. */
export function serverEnv(name: ServerVar): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

/** Wallets allowed into the admin pages (comma-separated ADMIN_WALLETS). */
export function adminWallets(): string[] {
  return (process.env.ADMIN_WALLETS ?? "")
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);
}
