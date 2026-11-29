import type { TokenSymbol } from "@/lib/agents/tokens";
import type { Timeframe } from "@/lib/validation/strategy";

/** One OHLCV bar. `t` = open time (ms, UTC). `v` = quote volume in USD(T). */
export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface TokenQuote {
  symbol: TokenSymbol;
  name: string;
  image: string | null;
  price: number;
  change24hPct: number | null;
  volume24hUsd: number | null;
  marketCapUsd: number | null;
  sparkline7d: number[];
}

export const TF_MS: Record<Timeframe, number> = { "1h": 3_600_000, "4h": 14_400_000, "1d": 86_400_000 };

export interface MarketSource {
  name: string;
  live: boolean;
}
