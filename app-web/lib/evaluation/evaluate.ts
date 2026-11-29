import type { AgentLimits } from "@/lib/agents/limits";
import type { Metrics } from "@/lib/engine/metrics";
import type { Trade } from "@/lib/engine/simulator";
import { EVAL_THRESHOLDS, PF_X100_INFINITE } from "./config";

export interface Criterion {
  id: "backtest" | "trades" | "drawdown" | "profit_factor" | "risk" | "fingerprint";
  label: string;
  passed: boolean;
  value: string;
  requirement: string;
}

export interface EvaluationInput {
  strategyVersion: number | null;
  fingerprintMatches: boolean;
  /** Longest (then most recent) backtest of the current version, with its trades. */
  run: { id: string; days: number; token: string; initialBalance: number; metrics: Metrics; trades: Trade[] } | null;
  limits: AgentLimits;
}

export interface OnchainMetrics {
  trades: number;
  returnBps: number;
  maxDrawdownBps: number;
  profitFactorX100: number;
}

export interface EvaluationReport {
  strategyVersion: number | null;
  runId: string | null;
  criteria: Criterion[];
  passed: boolean;
  riskScore: "Low" | "Medium" | "High" | null;
  strengths: string[];
  weaknesses: string[];
  remaining: string[];
  onchain: OnchainMetrics | null;
}

/** Independent post-hoc check that no simulated trade broke the on-chain limits. */
export function riskViolations(trades: Trade[], initialBalance: number, limits: AgentLimits): string[] {
  const issues: string[] = [];
  const sorted = [...trades].sort((a, b) => a.entryTime - b.entryTime);
  for (const t of sorted) {
    // Upper bound on equity at entry: start balance + profits realised before it + gains of positions still open
    // (their final P&L as a proxy), with 2% tolerance for marking.
    const realized = sorted.filter((x) => x.exitTime <= t.entryTime).reduce((a, x) => a + x.pnl, 0);
    const openGains = sorted
      .filter((x) => x !== t && x.entryTime <= t.entryTime && x.exitTime > t.entryTime)
      .reduce((a, x) => a + Math.max(0, x.pnl), 0);
    const maxNotional = ((initialBalance + Math.max(0, realized + openGains)) * limits.maxTradeBps) / 10_000;
    const notional = t.qty * t.entryPrice;
    if (notional > maxNotional * 1.02 + 0.01) issues.push(`Trade #${t.id} used ${notional.toFixed(2)} > cap ${maxNotional.toFixed(2)}`);
    const concurrent = sorted.filter((x) => x.entryTime <= t.entryTime && x.exitTime > t.entryTime).length;
    if (concurrent > limits.maxOpenPositions) issues.push(`${concurrent} positions open at once (limit ${limits.maxOpenPositions})`);
  }
  return [...new Set(issues)];
}

export function toOnchainMetrics(m: Metrics): OnchainMetrics {
  const pf = m.profitFactor === null ? (m.trades > 0 ? PF_X100_INFINITE : 0) : Math.min(PF_X100_INFINITE, Math.floor(m.profitFactor * 100));
  return {
    trades: m.trades,
    returnBps: Math.max(-2_147_483_648, Math.min(2_147_483_647, Math.round(m.totalReturnPct * 100))),
    // Round drawdown up so the on-chain value is never more flattering than the real one.
    maxDrawdownBps: Math.min(65_535, Math.ceil(m.maxDrawdownPct * 100)),
    profitFactorX100: pf,
  };
}

const pct = (n: number) => `${n.toFixed(2)}%`;

export function evaluate(input: EvaluationInput): EvaluationReport {
  const T = EVAL_THRESHOLDS;
  const run = input.run;
  const m = run?.metrics;
  const pf = m ? (m.profitFactor === null ? (m.trades > 0 ? Infinity : 0) : m.profitFactor) : 0;
  const violations = run ? riskViolations(run.trades, run.initialBalance, input.limits) : [];

  const criteria: Criterion[] = [
    {
      id: "backtest",
      label: `Backtest of at least ${T.minBacktestDays} days`,
      passed: Boolean(run && run.days >= T.minBacktestDays),
      value: run ? `${run.days} days on ${run.token}` : "none for the current version",
      requirement: `>= ${T.minBacktestDays} days`,
    },
    { id: "trades", label: "Enough trades to judge", passed: Boolean(m && m.trades >= T.minTrades), value: m ? `${m.trades}` : "—", requirement: `>= ${T.minTrades}` },
    {
      id: "drawdown",
      label: "Max drawdown",
      passed: Boolean(m && m.maxDrawdownPct <= T.maxDrawdownPct),
      value: m ? pct(m.maxDrawdownPct) : "—",
      requirement: `<= ${T.maxDrawdownPct}%`,
    },
    {
      id: "profit_factor",
      label: "Profit factor",
      passed: Boolean(m && pf >= T.minProfitFactor),
      value: m ? (pf === Infinity ? "∞" : pf.toFixed(2)) : "—",
      requirement: `>= ${T.minProfitFactor}`,
    },
    {
      id: "risk",
      label: "No risk-limit violations",
      passed: Boolean(run) && violations.length === 0,
      value: run ? (violations.length ? violations[0] : "every trade within on-chain limits") : "—",
      requirement: "0 violations",
    },
    {
      id: "fingerprint",
      label: "Strategy matches on-chain fingerprint",
      passed: input.fingerprintMatches,
      value: input.strategyVersion ? `v${input.strategyVersion}` : "no approved version",
      requirement: "hash on-chain = approved version",
    },
  ];

  const passed = criteria.every((c) => c.passed);
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  if (m) {
    if (m.totalReturnPct > m.buyHoldReturnPct) strengths.push(`Beat buy-and-hold by ${(m.totalReturnPct - m.buyHoldReturnPct).toFixed(2)} points`);
    else weaknesses.push(`Trailed buy-and-hold by ${(m.buyHoldReturnPct - m.totalReturnPct).toFixed(2)} points`);
    if (m.maxDrawdownPct <= 10) strengths.push(`Shallow drawdown (${pct(m.maxDrawdownPct)})`);
    else if (m.maxDrawdownPct > T.maxDrawdownPct) weaknesses.push(`Drawdown of ${pct(m.maxDrawdownPct)} is above the ${T.maxDrawdownPct}% limit`);
    if (pf >= 1.5) strengths.push(`Strong profit factor (${pf === Infinity ? "∞" : pf.toFixed(2)})`);
    else if (pf < T.minProfitFactor) weaknesses.push(`Losses outweigh gains (profit factor ${pf.toFixed(2)})`);
    if (m.winRatePct >= 50) strengths.push(`Wins ${m.winRatePct.toFixed(0)}% of trades`);
    else if (m.trades > 0) weaknesses.push(`Wins only ${m.winRatePct.toFixed(0)}% of trades`);
    if (m.trades < T.minTrades) weaknesses.push(`Only ${m.trades} trades: too few to trust the numbers`);
    if (violations.length === 0) strengths.push("Stayed inside every on-chain risk limit");
  }

  const riskScore: EvaluationReport["riskScore"] = m
    ? m.maxDrawdownPct < 10 && input.limits.maxTradeBps <= 500
      ? "Low"
      : m.maxDrawdownPct <= T.maxDrawdownPct
        ? "Medium"
        : "High"
    : null;

  return {
    strategyVersion: input.strategyVersion,
    runId: run?.id ?? null,
    criteria,
    passed,
    riskScore,
    strengths,
    weaknesses,
    remaining: criteria.filter((c) => !c.passed).map((c) => `${c.label}: ${c.value} (needs ${c.requirement})`),
    onchain: m ? toOnchainMetrics(m) : null,
  };
}
