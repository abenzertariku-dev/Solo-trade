import { SOLANA_CLUSTER } from "./config";

const BASE = "https://explorer.solana.com";

function clusterParam(): string {
  return SOLANA_CLUSTER === "mainnet-beta" ? "" : `?cluster=${SOLANA_CLUSTER === "localnet" ? "custom" : SOLANA_CLUSTER}`;
}

export function explorerAddressUrl(address: string): string {
  return `${BASE}/address/${address}${clusterParam()}`;
}

export function explorerTxUrl(signature: string): string {
  return `${BASE}/tx/${signature}${clusterParam()}`;
}

export const DEVNET_FAUCET_URL = "https://faucet.solana.com";
