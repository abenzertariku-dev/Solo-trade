/** Eligibility thresholds. The on-chain program enforces the same trades / drawdown / profit factor values. */
export const EVAL_THRESHOLDS = {
  minTrades: 10,
  maxDrawdownPct: 20,
  minProfitFactor: 1.1,
  minBacktestDays: 90,
} as const;

/** u16 max, used on-chain for "no losing trades" (infinite profit factor). */
export const PF_X100_INFINITE = 65_535;
