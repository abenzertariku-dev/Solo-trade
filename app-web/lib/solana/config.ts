export type Cluster = "devnet" | "mainnet-beta" | "testnet" | "localnet";

export const SOLANA_CLUSTER: Cluster =
  (process.env.NEXT_PUBLIC_SOLANA_CLUSTER as Cluster | undefined) ?? "devnet";

export const SOLANA_RPC_URL: string =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

export const NETWORK_LABEL = SOLANA_CLUSTER === "mainnet-beta" ? "Mainnet" : "Devnet";
