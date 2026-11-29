import type { AgentLimits } from "@/lib/agents/limits";
import type { Strategy } from "@/lib/validation/strategy";

/**
 * Risk checks enforced by the engine on every simulated trade, independent of the AI.
 * The on-chain limits are applied again here even though the strategy was clamped on save.
 */

export interface RiskState {
  openPositions: number;
  equity: number;
  dayStartEquity: number;
}

export interface RiskDecision {
  allowed: boolean;
  /** Notional to allocate (USD) when allowed. */
  notional: number;
  reason?: string;
}

export function effectiveRisk(strategy: Strategy, limits?: AgentLimits) {
  const sizePct = Math.min(strategy.risk.positionSizePct, limits ? limits.maxTradeBps / 100 : Infinity);
  const maxOpen = Math.min(strategy.risk.maxOpenPositions, limits?.maxOpenPositions ?? Infinity);
  const dailyLossPct = Math.min(strategy.risk.maxDailyLossPct, limits ? limits.maxDailyLossBps / 100 : Infinity);
  return { sizePct, maxOpen, dailyLossPct };
}

/** Today's P&L in % relative to the equity at the start of the (UTC) day. */
export function dayPnlPct(state: RiskState): number {
  return state.dayStartEquity > 0 ? (state.equity / state.dayStartEquity - 1) * 100 : 0;
}

export function checkEntry(state: RiskState, cash: number, strategy: Strategy, limits?: AgentLimits): RiskDecision {
  const r = effectiveRisk(strategy, limits);
  if (state.openPositions >= r.maxOpen) {
    return { allowed: false, notional: 0, reason: `max open positions (${r.maxOpen}) reached` };
  }
  const today = dayPnlPct(state);
  if (today <= -r.dailyLossPct) {
    return { allowed: false, notional: 0, reason: `daily loss limit hit (${today.toFixed(2)}% today, limit −${r.dailyLossPct}%)` };
  }
  const notional = Math.min((state.equity * r.sizePct) / 100, cash);
  if (notional <= 0.01) return { allowed: false, notional: 0, reason: "not enough virtual cash" };
  return { allowed: true, notional };
}
