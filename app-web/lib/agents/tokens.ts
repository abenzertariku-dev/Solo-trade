/**
 * Tokens an agent may trade. Mints are the Solana mainnet mint addresses, used on-chain
 * only as stable token identifiers in `allowed_tokens` (no tokens move in this version).
 */
export const TOKENS = [
  { symbol: "SOL", name: "Solana", mint: "So11111111111111111111111111111111111111112" },
  { symbol: "JUP", name: "Jupiter", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { symbol: "BONK", name: "Bonk", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { symbol: "JTO", name: "Jito", mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL" },
  { symbol: "PYTH", name: "Pyth Network", mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3" },
  { symbol: "RAY", name: "Raydium", mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R" },
] as const;

export type TokenSymbol = (typeof TOKENS)[number]["symbol"];

export const TOKEN_SYMBOLS = TOKENS.map((t) => t.symbol) as [TokenSymbol, ...TokenSymbol[]];

export const MAX_ALLOWED_TOKENS = 5;

export function mintForSymbol(symbol: TokenSymbol): string {
  const token = TOKENS.find((t) => t.symbol === symbol);
  if (!token) throw new Error(`Unknown token ${symbol}`);
  return token.mint;
}

/** Maps on-chain mints back to symbols. Unknown mints are kept as shortened addresses. */
export function symbolForMint(mint: string): string {
  return TOKENS.find((t) => t.mint === mint)?.symbol ?? `${mint.slice(0, 4)}…`;
}
