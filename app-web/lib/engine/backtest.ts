import type { AgentLimits } from "@/lib/agents/limits";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/validation/strategy";
import { computeMetrics, type Metrics } from "./metrics";
import { buildSeries, closeAll, initialState, stepBar, type SimEvent, type SimParams, type Trade } from "./simulator";

export interface CurvePoint {
  t: number;
  equity: number;
  buyHold: number;
}

export interface BacktestResult {
  metrics: Metrics;
  trades: Trade[];
  /** Downsampled for charts (<= maxPoints). Metrics are computed on every bar. */
  curve: CurvePoint[];
  events: SimEvent[];
  bars: number;
  riskBlocks: number;
}

/** Keeps first and last points and evenly strides the rest. */
export function downsample<T>(points: T[], maxPoints: number): T[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  return Array.from({ length: maxPoints }, (_, k) => points[Math.round(k * step)]);
}

export function runBacktest(
  candles: Candle[],
  strategy: Strategy,
  params: SimParams,
  limits?: AgentLimits,
  opts: { maxPoints?: number; startIndex?: number } = {},
): BacktestResult {
  const maxPoints = opts.maxPoints ?? 600;
  // Bars before startIndex are warm-up history for indicators; trading starts at startIndex.
  const start = Math.min(opts.startIndex ?? 0, Math.max(0, candles.length - 2));
  if (candles.length - start < 2) throw new Error("Not enough candles to backtest");
  const series = buildSeries(candles);
  const state = initialState(params);
  for (let i = start; i < candles.length; i++) stepBar(state, candles, i, strategy, params, series, limits);
  closeAll(state, candles[candles.length - 1], params, "Closed at end of backtest");

  // Buy and hold: all-in at the first traded open, same fee and slippage, marked at each close.
  const bhPrice = candles[start].o * (1 + params.slippagePct / 100);
  const bhQty = (params.initialBalance * (1 - params.feePct / 100)) / bhPrice;
  const curve = state.equity.map((e, k) => ({ t: e.t, equity: e.equity, buyHold: bhQty * candles[start + k].c }));
  const buyHoldFinal = bhQty * candles[candles.length - 1].c;

  return {
    metrics: computeMetrics(state.trades, state.equity, params.initialBalance, buyHoldFinal, strategy.timeframe),
    trades: state.trades,
    curve: downsample(curve, maxPoints),
    events: state.events.slice(-200),
    bars: candles.length - start,
    riskBlocks: state.events.filter((e) => e.kind === "blocked").length,
  };
}
