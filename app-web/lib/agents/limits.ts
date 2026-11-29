export type RiskLevel = "conservative" | "balanced" | "aggressive";

/** Limits as stored on-chain (basis points). */
export interface AgentLimits {
  maxTradeBps: number;
  maxDailyLossBps: number;
  maxOpenPositions: number;
}

/** Ranges enforced by the Solana program. Keep in sync with constants.rs. */
export const LIMIT_RANGES = {
  maxTradePct: { min: 0.5, max: 25, step: 0.5 },
  maxDailyLossPct: { min: 1, max: 20, step: 0.5 },
  maxOpenPositions: { min: 1, max: 5, step: 1 },
} as const;

export const RISK_PRESETS: Record<RiskLevel, { label: string; description: string; limits: AgentLimits }> = {
  conservative: {
    label: "Conservative",
    description: "Small positions, tight daily loss cap, one trade at a time.",
    limits: { maxTradeBps: 200, maxDailyLossBps: 300, maxOpenPositions: 1 },
  },
  balanced: {
    label: "Balanced",
    description: "Moderate sizing with room for two open positions.",
    limits: { maxTradeBps: 500, maxDailyLossBps: 500, maxOpenPositions: 2 },
  },
  aggressive: {
    label: "Aggressive",
    description: "Larger positions and a wider loss budget. Higher risk.",
    limits: { maxTradeBps: 1000, maxDailyLossBps: 1000, maxOpenPositions: 3 },
  },
};

export const RISK_LEVELS = Object.keys(RISK_PRESETS) as RiskLevel[];

export const pctToBps = (pct: number): number => Math.round(pct * 100);
export const bpsToPct = (bps: number): number => bps / 100;

export function isValidLimits(l: AgentLimits): boolean {
  return (
    Number.isInteger(l.maxTradeBps) &&
    l.maxTradeBps >= 1 &&
    l.maxTradeBps <= 2500 &&
    Number.isInteger(l.maxDailyLossBps) &&
    l.maxDailyLossBps >= 1 &&
    l.maxDailyLossBps <= 2000 &&
    Number.isInteger(l.maxOpenPositions) &&
    l.maxOpenPositions >= 1 &&
    l.maxOpenPositions <= 5
  );
}

/** Closest preset for limits that came from chain (e.g. imported agents). */
export function inferRiskLevel(l: AgentLimits): RiskLevel {
  if (l.maxTradeBps <= 300) return "conservative";
  if (l.maxTradeBps <= 700) return "balanced";
  return "aggressive";
}
