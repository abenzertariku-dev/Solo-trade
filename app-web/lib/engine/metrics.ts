import type { Timeframe } from "@/lib/validation/strategy";
import type { EquityPoint, Trade } from "./simulator";

export interface Metrics {
  totalReturnPct: number;
  buyHoldReturnPct: number;
  trades: number;
  winRatePct: number;
  maxDrawdownPct: number;
  /** null when there were no losing trades (infinite profit factor) or no trades. */
  profitFactor: number | null;
  avgWinPct: number;
  avgLossPct: number;
  sharpe: number;
  finalBalance: number;
  feesPaid: number;
}

const BARS_PER_YEAR: Record<Timeframe, number> = { "1h": 24 * 365, "4h": 6 * 365, "1d": 365 };

export function maxDrawdownPct(values: number[]): number {
  let peak = -Infinity;
  let maxDd = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    if (peak > 0) maxDd = Math.max(maxDd, (1 - v / peak) * 100);
  }
  return maxDd;
}

/** Annualised mean/stdev of per-bar equity returns (risk-free rate 0). "Sharpe-like", not a true Sharpe. */
export function sharpeLike(values: number[], tf: Timeframe): number {
  if (values.length < 3) return 0;
  const rets = values.slice(1).map((v, i) => v / values[i] - 1);
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length);
  return sd === 0 ? 0 : (mean / sd) * Math.sqrt(BARS_PER_YEAR[tf]);
}

export function profitFactor(trades: Trade[]): number | null {
  const gp = trades.filter((t) => t.pnl > 0).reduce((a, t) => a + t.pnl, 0);
  const gl = -trades.filter((t) => t.pnl < 0).reduce((a, t) => a + t.pnl, 0);
  if (gl === 0) return null;
  return gp / gl;
}

export function computeMetrics(
  trades: Trade[],
  equity: EquityPoint[],
  initialBalance: number,
  buyHoldFinal: number,
  tf: Timeframe,
): Metrics {
  const values = equity.map((e) => e.equity);
  const final = values.at(-1) ?? initialBalance;
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  return {
    totalReturnPct: (final / initialBalance - 1) * 100,
    buyHoldReturnPct: (buyHoldFinal / initialBalance - 1) * 100,
    trades: trades.length,
    winRatePct: trades.length ? (wins.length / trades.length) * 100 : 0,
    maxDrawdownPct: maxDrawdownPct([initialBalance, ...values]),
    profitFactor: profitFactor(trades),
    avgWinPct: avg(wins.map((t) => t.pnlPct)),
    avgLossPct: avg(losses.map((t) => t.pnlPct)),
    sharpe: sharpeLike([initialBalance, ...values], tf),
    finalBalance: final,
    feesPaid: trades.reduce((a, t) => a + t.fees, 0),
  };
}
