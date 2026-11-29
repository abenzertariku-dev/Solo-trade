import "server-only";
import { TOKENS, type TokenSymbol } from "@/lib/agents/tokens";
import type { Timeframe } from "@/lib/validation/strategy";
import { binanceCandles, binanceTickers } from "./binance";
import { readCachedCandles, writeCachedCandles } from "./cache";
import { coingeckoCandles, coingeckoQuotes } from "./coingecko";
import { TF_MS, type Candle, type TokenQuote } from "./types";

export class MarketDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MarketDataError";
  }
}

let quoteCache: { at: number; quotes: TokenQuote[]; source: string } | null = null;
const QUOTE_TTL_MS = 60_000;

/** Current prices: CoinGecko first, Binance 24h tickers (+1h klines for sparklines) as fallback. */
export async function getQuotes(): Promise<{ quotes: TokenQuote[]; source: string; updatedAt: number }> {
  if (quoteCache && Date.now() - quoteCache.at < QUOTE_TTL_MS) {
    return { quotes: quoteCache.quotes, source: quoteCache.source, updatedAt: quoteCache.at };
  }
  let quotes: TokenQuote[];
  let source = "CoinGecko";
  try {
    quotes = await coingeckoQuotes();
    if (quotes.length === 0) throw new Error("empty");
  } catch (primaryErr) {
    console.warn("CoinGecko quotes failed, falling back to Binance", primaryErr);
    try {
      const tickers = await binanceTickers();
      const now = Date.now();
      quotes = await Promise.all(
        TOKENS.filter((t) => tickers.has(t.symbol)).map(async (t) => {
          const k = tickers.get(t.symbol)!;
          const spark = await binanceCandles(t.symbol, "1h", now - 7 * 86_400_000, now).catch(() => []);
          return {
            symbol: t.symbol,
            name: t.name,
            image: null,
            price: Number(k.lastPrice),
            change24hPct: Number(k.priceChangePercent),
            volume24hUsd: Number(k.quoteVolume),
            marketCapUsd: null,
            sparkline7d: spark.map((c) => c.c),
          };
        }),
      );
      source = "Binance";
    } catch (fallbackErr) {
      console.error("Binance quotes failed too", fallbackErr);
      if (quoteCache) return { quotes: quoteCache.quotes, source: `${quoteCache.source} (cached)`, updatedAt: quoteCache.at };
      throw new MarketDataError("Live prices are unavailable right now. Please try again shortly.");
    }
  }
  quoteCache = { at: Date.now(), quotes, source };
  return { quotes, source, updatedAt: quoteCache.at };
}

/**
 * Closed candles for [from, to). Served from the Supabase cache when it already covers the range,
 * otherwise fetched from Binance (OHLCV), falling back to CoinGecko, then written back to the cache.
 */
export async function getCandles(
  symbol: TokenSymbol,
  tf: Timeframe,
  from: number,
  to: number,
): Promise<{ candles: Candle[]; source: string }> {
  const size = TF_MS[tf];
  const alignedFrom = Math.floor(from / size) * size;
  const lastClosed = Math.floor(Math.min(to, Date.now()) / size) * size; // open time of the forming bar
  const expected = Math.max(0, (lastClosed - alignedFrom) / size);

  const cached = await readCachedCandles(symbol, tf, alignedFrom, lastClosed).catch(() => []);
  if (expected > 0 && cached.length >= expected - 1 && (cached.at(-1)?.t ?? 0) >= lastClosed - 2 * size) {
    return { candles: cached, source: "Binance (cached)" };
  }

  let candles: Candle[];
  let source = "Binance";
  try {
    candles = await binanceCandles(symbol, tf, alignedFrom, lastClosed);
    if (candles.length === 0) throw new Error("no candles");
  } catch (primaryErr) {
    console.warn("Binance candles failed, falling back to CoinGecko", primaryErr);
    try {
      candles = await coingeckoCandles(symbol, tf, alignedFrom, lastClosed);
      source = "CoinGecko";
    } catch (fallbackErr) {
      console.error("CoinGecko candles failed too", fallbackErr);
      if (cached.length > 0) return { candles: cached, source: "Binance (cached, may be incomplete)" };
      throw new MarketDataError("Historical prices are unavailable right now. Please try again shortly.");
    }
  }
  if (source === "Binance") await writeCachedCandles(symbol, tf, candles).catch((e) => console.error("cache write failed", e));
  return { candles, source };
}
