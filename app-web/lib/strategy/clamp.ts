import type { AgentLimits } from "@/lib/agents/limits";
import type { Strategy } from "@/lib/validation/strategy";
import type { StrategyChange } from "./changes";

/**
 * On-chain limits win over anything the AI or the user proposes.
 * These functions run on the server for every proposal and every save, independent of the model.
 */

export interface ClampContext {
  limits: AgentLimits;
  allowedTokens: string[]; // symbols the on-chain account allows
}

const fmt = (n: number) => `${Number(n.toFixed(2))}%`;

export function maxPositionPct(l: AgentLimits) {
  return l.maxTradeBps / 100;
}
export function maxDailyLossPct(l: AgentLimits) {
  return l.maxDailyLossBps / 100;
}

/** Clamps one proposed change. Returns the (possibly capped) change and a warning when it was capped. */
export function clampChange(change: StrategyChange, ctx: ClampContext): { change: StrategyChange; warning?: string } {
  if (change.action === "remove") return { change };
  const r = change.rule;
  const cap = (value: number, max: number, what: string) =>
    value > max
      ? {
          value: max,
          warning: `This exceeds your on-chain limit of ${fmt(max)} ${what}. I'll cap it at ${fmt(max)}.`,
        }
      : { value };

  switch (r.kind) {
    case "position_size": {
      const { value, warning } = cap(r.pct, maxPositionPct(ctx.limits), "per trade");
      return { change: { ...change, rule: { ...r, pct: value } }, warning };
    }
    case "max_daily_loss": {
      const { value, warning } = cap(r.pct, maxDailyLossPct(ctx.limits), "daily loss");
      return { change: { ...change, rule: { ...r, pct: value } }, warning };
    }
    case "max_open_positions": {
      const max = ctx.limits.maxOpenPositions;
      return r.count > max
        ? {
            change: { ...change, rule: { ...r, count: max } },
            warning: `This exceeds your on-chain limit of ${max} open position${max > 1 ? "s" : ""}. I'll cap it at ${max}.`,
          }
        : { change };
    }
    case "tokens": {
      const allowed = r.tokens.filter((t) => ctx.allowedTokens.includes(t));
      const dropped = r.tokens.filter((t) => !ctx.allowedTokens.includes(t));
      if (dropped.length === 0) return { change };
      const tokens = allowed.length ? allowed : [ctx.allowedTokens[0] as (typeof r.tokens)[number]];
      return {
        change: { ...change, rule: { ...r, tokens } },
        warning: `${dropped.join(", ")} ${dropped.length > 1 ? "aren't" : "isn't"} in this agent's on-chain allowed tokens, so I left ${dropped.length > 1 ? "them" : "it"} out.`,
      };
    }
    default:
      return { change };
  }
}

/** Clamps a whole strategy to on-chain limits. Used on save, whatever the client sent. */
export function clampStrategy(strategy: Strategy, ctx: ClampContext): { strategy: Strategy; warnings: string[] } {
  const s = structuredClone(strategy);
  const warnings: string[] = [];
  const maxPos = maxPositionPct(ctx.limits);
  const maxLoss = maxDailyLossPct(ctx.limits);

  if (s.risk.positionSizePct > maxPos) {
    warnings.push(`Position size capped at the on-chain limit of ${fmt(maxPos)}.`);
    s.risk.positionSizePct = maxPos;
  }
  if (s.risk.maxDailyLossPct > maxLoss) {
    warnings.push(`Max daily loss capped at the on-chain limit of ${fmt(maxLoss)}.`);
    s.risk.maxDailyLossPct = maxLoss;
  }
  if (s.risk.maxOpenPositions > ctx.limits.maxOpenPositions) {
    warnings.push(`Open positions capped at the on-chain limit of ${ctx.limits.maxOpenPositions}.`);
    s.risk.maxOpenPositions = ctx.limits.maxOpenPositions;
  }
  const tokens = s.tokens.filter((t) => ctx.allowedTokens.includes(t));
  if (tokens.length !== s.tokens.length) {
    warnings.push("Removed tokens that aren't allowed on-chain.");
    s.tokens = tokens.length ? tokens : ([ctx.allowedTokens[0]] as Strategy["tokens"]);
  }
  return { strategy: s, warnings };
}

/** Starting point for a brand-new agent: no rules yet, risk inside the on-chain limits. */
export function defaultStrategy(ctx: ClampContext): Strategy {
  return {
    version: 0,
    tokens: ctx.allowedTokens.slice(0, 5) as Strategy["tokens"],
    timeframe: "1h",
    entry: { logic: "ALL", conditions: [] },
    exit: {},
    risk: defaultRisk(ctx.limits),
  };
}

export function defaultRisk(l: AgentLimits): Strategy["risk"] {
  return {
    positionSizePct: Math.min(2, maxPositionPct(l)),
    maxOpenPositions: 1,
    maxDailyLossPct: Math.min(3, maxDailyLossPct(l)),
  };
}
