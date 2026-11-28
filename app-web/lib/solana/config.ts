import { PublicKey } from "@solana/web3.js";

export type Cluster = "devnet" | "mainnet-beta" | "testnet" | "localnet";

export const SOLANA_CLUSTER: Cluster =
  (process.env.NEXT_PUBLIC_SOLANA_CLUSTER as Cluster | undefined) ?? "devnet";

export const SOLANA_RPC_URL: string =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

/** Null until the program is deployed and NEXT_PUBLIC_PROGRAM_ID is set. */
export function getProgramId(): PublicKey | null {
  const raw = process.env.NEXT_PUBLIC_PROGRAM_ID;
  if (!raw) return null;
  try {
    return new PublicKey(raw);
  } catch {
    return null;
  }
}

export const NETWORK_LABEL = SOLANA_CLUSTER === "mainnet-beta" ? "Mainnet" : "Devnet";
