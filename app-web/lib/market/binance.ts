import type { TokenSymbol } from "@/lib/agents/tokens";
import type { Timeframe } from "@/lib/validation/strategy";
import { TF_MS, type Candle } from "./types";

/** Binance public market-data mirror (no key, not geo-restricted like api.binance.com). */
const BASE = "https://data-api.binance.vision/api/v3";

export const BINANCE_PAIRS: Record<TokenSymbol, string> = {
  SOL: "SOLUSDT",
  JUP: "JUPUSDT",
  BONK: "BONKUSDT",
  JTO: "JTOUSDT",
  PYTH: "PYTHUSDT",
  RAY: "RAYUSDT",
};

type Kline = [number, string, string, string, string, string, number, string, ...unknown[]];

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Binance ${res.status} for ${path}`);
  return (await res.json()) as T;
}

/** Closed candles in [from, to). `v` is quote volume in USDT. Pages through the 1000-bar limit. */
export async function binanceCandles(symbol: TokenSymbol, tf: Timeframe, from: number, to: number): Promise<Candle[]> {
  const out: Candle[] = [];
  let start = from;
  const now = Date.now();
  while (start < to) {
    const rows = await get<Kline[]>(
      `/klines?symbol=${BINANCE_PAIRS[symbol]}&interval=${tf}&startTime=${start}&endTime=${to - 1}&limit=1000`,
    );
    if (rows.length === 0) break;
    for (const r of rows) {
      if (r[6] >= now) continue; // still forming
      out.push({ t: r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[7] });
    }
    const last = rows[rows.length - 1][0];
    if (rows.length < 1000) break;
    start = last + TF_MS[tf];
  }
  return out;
}

interface Ticker24h {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  quoteVolume: string;
}

export async function binanceTickers(): Promise<Map<TokenSymbol, Ticker24h>> {
  const symbols = encodeURIComponent(JSON.stringify(Object.values(BINANCE_PAIRS)));
  const rows = await get<Ticker24h[]>(`/ticker/24hr?symbols=${symbols}`);
  const bySymbol = new Map<TokenSymbol, Ticker24h>();
  for (const [sym, pair] of Object.entries(BINANCE_PAIRS) as [TokenSymbol, string][]) {
    const row = rows.find((r) => r.symbol === pair);
    if (row) bySymbol.set(sym, row);
  }
  return bySymbol;
}
