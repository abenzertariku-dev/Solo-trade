import type { Candle } from "@/lib/market/types";
import { describeWindow } from "@/lib/strategy/describe";
import type { Condition, Strategy, Timeframe } from "@/lib/validation/strategy";
import { pctChange, rsi, sma, volatility } from "./indicators";

/** Window used by the strategy-level volatility filter (bars). */
export const FILTER_VOL_LOOKBACK = 24;

export interface Series {
  closes: number[];
  get(key: string): number[];
}

/** Lazily computes and caches indicator series for one candle set. */
export function buildSeries(candles: Candle[]): Series {
  const closes = candles.map((c) => c.c);
  const volumes = candles.map((c) => c.v);
  const cache = new Map<string, number[]>();
  return {
    closes,
    get(key) {
      const hit = cache.get(key);
      if (hit) return hit;
      const [kind, n] = key.split(":");
      const p = Number(n);
      const s =
        kind === "sma" ? sma(closes, p)
        : kind === "rsi" ? rsi(closes, p)
        : kind === "pct" ? pctChange(closes, p)
        : kind === "volpct" ? pctChange(volumes, p)
        : kind === "vol" ? volatility(closes, p)
        : (() => {
            throw new Error(`Unknown series ${key}`);
          })();
      cache.set(key, s);
      return s;
    },
  };
}

const f = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : "n/a");
const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`;
const cmp = (a: number, op: ">" | "<", b: number) => (op === ">" ? a > b : a < b);

/** Evaluates one condition at bar i. Returns null when there isn't enough history. */
export function evalCondition(
  c: Condition,
  s: Series,
  i: number,
  tf: Timeframe,
): { pass: boolean; reason: string } | null {
  switch (c.type) {
    case "price_change_pct": {
      const v = s.get(`pct:${c.lookbackBars}`)[i];
      if (!Number.isFinite(v)) return null;
      return { pass: cmp(v, c.op, c.value), reason: `price ${signed(v)} in ${describeWindow(c.lookbackBars, tf)}` };
    }
    case "rsi": {
      const v = s.get(`rsi:${c.period}`)[i];
      if (!Number.isFinite(v)) return null;
      return { pass: cmp(v, c.op, c.value), reason: `RSI(${c.period})=${f(v, 1)} ${c.op} ${c.value}` };
    }
    case "sma_cross": {
      const fast = s.get(`sma:${c.fast}`);
      const slow = s.get(`sma:${c.slow}`);
      if (i < 1 || ![fast[i], slow[i], fast[i - 1], slow[i - 1]].every(Number.isFinite)) return null;
      const pass =
        c.direction === "above"
          ? fast[i - 1] <= slow[i - 1] && fast[i] > slow[i]
          : fast[i - 1] >= slow[i - 1] && fast[i] < slow[i];
      return { pass, reason: `SMA(${c.fast})=${f(fast[i])} crossed ${c.direction} SMA(${c.slow})=${f(slow[i])}` };
    }
    case "price_vs_sma": {
      const m = s.get(`sma:${c.period}`)[i];
      if (!Number.isFinite(m)) return null;
      const price = s.closes[i];
      return { pass: cmp(price, c.op, m), reason: `price ${f(price, 4)} ${c.op} SMA(${c.period})=${f(m, 4)}` };
    }
    case "volume_change_pct": {
      const v = s.get(`volpct:${c.lookbackBars}`)[i];
      if (!Number.isFinite(v)) return null;
      return { pass: cmp(v, c.op, c.value), reason: `volume ${signed(v)} vs ${describeWindow(c.lookbackBars, tf)} ago` };
    }
    case "volatility_pct": {
      const v = s.get(`vol:${c.lookbackBars}`)[i];
      if (!Number.isFinite(v)) return null;
      return { pass: cmp(v, c.op, c.value), reason: `volatility(${describeWindow(c.lookbackBars, tf)})=${f(v)}% ${c.op} ${c.value}%` };
    }
  }
}

export interface Signal {
  action: "buy" | "sell" | "hold";
  reasons: string[];
}

/** Entry signal at the close of bar i (ALL / ANY logic). Uses data up to i only. */
export function entrySignal(strategy: Strategy, s: Series, i: number): Signal {
  const results = strategy.entry.conditions.map((c) => evalCondition(c, s, i, strategy.timeframe));
  if (results.length === 0 || results.some((r) => r === null)) return { action: "hold", reasons: [] };
  const passed = results.filter((r) => r!.pass);
  const ok = strategy.entry.logic === "ALL" ? passed.length === results.length : passed.length > 0;
  return ok ? { action: "buy", reasons: passed.map((r) => r!.reason) } : { action: "hold", reasons: [] };
}

/** Signal-based exit at the close of bar i (any exit condition). TP/SL are handled intrabar by the backtester. */
export function exitSignal(strategy: Strategy, s: Series, i: number): Signal {
  for (const c of strategy.exit.conditions ?? []) {
    const r = evalCondition(c, s, i, strategy.timeframe);
    if (r?.pass) return { action: "sell", reasons: [r.reason] };
  }
  return { action: "hold", reasons: [] };
}

/** Strategy-level filters that block new entries at bar i. Returns the reason, or null. */
export function filterBlock(strategy: Strategy, s: Series, candles: Candle[], i: number): string | null {
  const maxVol = strategy.filters?.maxVolatilityPct;
  if (maxVol !== undefined) {
    const v = s.get(`vol:${FILTER_VOL_LOOKBACK}`)[i];
    if (Number.isFinite(v) && v > maxVol) return `volatility ${f(v)}% above filter ${maxVol}%`;
  }
  const minVol = strategy.filters?.minVolumeUsd;
  if (minVol !== undefined && candles[i].v < minVol) return `volume $${Math.round(candles[i].v).toLocaleString()} below filter`;
  return null;
}

/** Bars of history the strategy's indicators need before the first signal. */
export function warmupBars(strategy: Strategy): number {
  const lens = [...strategy.entry.conditions, ...(strategy.exit.conditions ?? [])].map((c) =>
    c.type === "sma_cross" ? c.slow + 1 : "period" in c ? c.period + 1 : c.lookbackBars + 1,
  );
  if (strategy.filters?.maxVolatilityPct !== undefined) lens.push(FILTER_VOL_LOOKBACK + 1);
  return Math.max(1, ...lens);
}
