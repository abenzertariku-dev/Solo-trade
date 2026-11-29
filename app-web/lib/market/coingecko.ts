import { TOKENS, type TokenSymbol } from "@/lib/agents/tokens";
import type { Timeframe } from "@/lib/validation/strategy";
import { TF_MS, type Candle, type TokenQuote } from "./types";

const BASE = "https://api.coingecko.com/api/v3";

export const COINGECKO_IDS: Record<TokenSymbol, string> = {
  SOL: "solana",
  JUP: "jupiter-exchange-solana",
  BONK: "bonk",
  JTO: "jito-governance-token",
  PYTH: "pyth-network",
  RAY: "raydium",
};

async function get<T>(path: string): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  const res = await fetch(`${BASE}${path}`, {
    headers: key ? { "x-cg-demo-api-key": key } : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`CoinGecko ${res.status} for ${path}`);
  return (await res.json()) as T;
}

interface MarketRow {
  id: string;
  image: string;
  current_price: number;
  price_change_percentage_24h: number | null;
  total_volume: number | null;
  market_cap: number | null;
  sparkline_in_7d?: { price: number[] };
}

export async function coingeckoQuotes(): Promise<TokenQuote[]> {
  const ids = Object.values(COINGECKO_IDS).join(",");
  const rows = await get<MarketRow[]>(
    `/coins/markets?vs_currency=usd&ids=${ids}&sparkline=true&price_change_percentage=24h`,
  );
  return TOKENS.flatMap((t) => {
    const r = rows.find((x) => x.id === COINGECKO_IDS[t.symbol]);
    if (!r) return [];
    return [
      {
        symbol: t.symbol,
        name: t.name,
        image: r.image ?? null,
        price: r.current_price,
        change24hPct: r.price_change_percentage_24h,
        volume24hUsd: r.total_volume,
        marketCapUsd: r.market_cap,
        sparkline7d: r.sparkline_in_7d?.price ?? [],
      },
    ];
  });
}

/**
 * Fallback candles built from CoinGecko market_chart points (hourly for <= 90 days, daily beyond).
 * Open/high/low come from the sampled points, so they are approximations of true OHLC.
 */
export async function coingeckoCandles(symbol: TokenSymbol, tf: Timeframe, from: number, to: number): Promise<Candle[]> {
  const days = Math.ceil((to - from) / 86_400_000);
  if (days > 90 && tf !== "1d") throw new Error("CoinGecko fallback only has daily data beyond 90 days");
  const data = await get<{ prices: [number, number][]; total_volumes: [number, number][] }>(
    `/coins/${COINGECKO_IDS[symbol]}/market_chart?vs_currency=usd&days=${days}`,
  );
  const size = TF_MS[tf];
  const buckets = new Map<number, Candle>();
  for (const [ts, price] of data.prices) {
    if (ts < from || ts >= to) continue;
    const t = Math.floor(ts / size) * size;
    const b = buckets.get(t);
    if (!b) buckets.set(t, { t, o: price, h: price, l: price, c: price, v: 0 });
    else {
      b.h = Math.max(b.h, price);
      b.l = Math.min(b.l, price);
      b.c = price;
    }
  }
  // total_volumes are rolling 24h volumes; scale to the bar size.
  for (const [ts, vol] of data.total_volumes) {
    const b = buckets.get(Math.floor(ts / size) * size);
    if (b) b.v = (vol * size) / 86_400_000;
  }
  const now = Date.now();
  return [...buckets.values()].filter((c) => c.t + size <= now).sort((a, b) => a.t - b.t);
}
