import type { Strategy } from "@/lib/validation/strategy";

/** Deterministic JSON: object keys sorted recursively, undefined dropped, arrays kept in order. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

/** SHA-256 (hex) of the canonical strategy JSON. This is the fingerprint written on-chain. */
export async function strategyHash(strategy: Strategy): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(strategy));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex: string): number[] {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error("Expected a 64-char hex SHA-256");
  return Array.from({ length: 32 }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16));
}
