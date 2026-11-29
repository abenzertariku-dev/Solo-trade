import type { AgentLimits } from "@/lib/agents/limits";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/validation/strategy";
import { buildSeries, initialState, markEquity, stepBar, type Position, type SimEvent, type SimParams, type Trade } from "./simulator";

export interface PaperSnapshot {
  balance: number; // equity marked at the last close
  cash: number;
  openPositions: Position[];
  trades: Trade[];
  equity: { t: number; equity: number }[];
  events: SimEvent[];
  lastBar: Candle | null;
  bars: number;
}

/**
 * Runs the paper engine from `startIndex` (earlier bars are indicator warm-up) to the last closed
 * candle, leaving open positions open and marked to the last close. Same engine as backtests.
 */
export function simulatePaper(
  candles: Candle[],
  startIndex: number,
  strategy: Strategy,
  params: SimParams,
  limits?: AgentLimits,
): PaperSnapshot {
  const state = initialState(params);
  const series = buildSeries(candles);
  for (let i = Math.max(0, startIndex); i < candles.length; i++) stepBar(state, candles, i, strategy, params, series, limits);
  const last = candles.at(-1) ?? null;
  return {
    balance: last ? markEquity(state, last.c) : params.initialBalance,
    cash: state.cash,
    openPositions: state.positions,
    trades: state.trades,
    equity: state.equity,
    events: state.events.slice(-100),
    lastBar: last,
    bars: Math.max(0, candles.length - startIndex),
  };
}

export const PAPER_PARAMS = { feePct: 0.1, slippagePct: 0.05 } as const;
