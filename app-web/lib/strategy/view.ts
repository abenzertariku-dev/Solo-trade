import type { Condition, Strategy } from "@/lib/validation/strategy";
import { RULE_GROUP, type Rule, type RuleGroup } from "./changes";
import { describeRule } from "./describe";

export interface RuleItem {
  /** Stable within one strategy: e.g. "entry:1", "exit:tp". */
  id: string;
  group: RuleGroup;
  rule: Rule;
  /** Index into entry/exit condition lists (for edit, delete and reorder). */
  index?: number;
}

/** Flattens a strategy into the rule cards shown in the Studio. */
export function strategyToRules(s: Strategy): RuleItem[] {
  const items: RuleItem[] = [];
  const push = (id: string, rule: Rule, index?: number) => items.push({ id, group: RULE_GROUP[rule.kind], rule, index });

  s.entry.conditions.forEach((condition, i) => push(`entry:${i}`, { kind: "entry_condition", condition }, i));
  if (s.entry.conditions.length > 1) push("entry:logic", { kind: "entry_logic", logic: s.entry.logic });
  if (s.exit.takeProfitPct !== undefined) push("exit:tp", { kind: "take_profit", pct: s.exit.takeProfitPct });
  if (s.exit.stopLossPct !== undefined) push("exit:sl", { kind: "stop_loss", pct: s.exit.stopLossPct });
  if (s.exit.trailingStopPct !== undefined) push("exit:trail", { kind: "trailing_stop", pct: s.exit.trailingStopPct });
  (s.exit.conditions ?? []).forEach((condition, i) => push(`exit:${i}`, { kind: "exit_condition", condition }, i));
  push("risk:size", { kind: "position_size", pct: s.risk.positionSizePct });
  push("risk:open", { kind: "max_open_positions", count: s.risk.maxOpenPositions });
  push("risk:daily", { kind: "max_daily_loss", pct: s.risk.maxDailyLossPct });
  if (s.filters?.maxVolatilityPct !== undefined) push("filter:vol", { kind: "max_volatility", pct: s.filters.maxVolatilityPct });
  if (s.filters?.minVolumeUsd !== undefined) push("filter:volume", { kind: "min_volume", usd: s.filters.minVolumeUsd });
  push("setup:tf", { kind: "timeframe", timeframe: s.timeframe });
  push("setup:tokens", { kind: "tokens", tokens: s.tokens });
  return items;
}

/** Replaces the condition at `index` (edit in place keeps its position). */
export function replaceConditionAt(s: Strategy, side: "entry" | "exit", index: number, condition: Condition): Strategy {
  const next = structuredClone(s);
  if (side === "entry") next.entry.conditions[index] = condition;
  else if (next.exit.conditions) next.exit.conditions[index] = condition;
  return next;
}

export function removeConditionAt(s: Strategy, side: "entry" | "exit", index: number): Strategy {
  const next = structuredClone(s);
  if (side === "entry") next.entry.conditions.splice(index, 1);
  else {
    next.exit.conditions?.splice(index, 1);
    if (next.exit.conditions?.length === 0) delete next.exit.conditions;
  }
  return next;
}

export function moveConditionAt(s: Strategy, side: "entry" | "exit", index: number, delta: -1 | 1): Strategy {
  const next = structuredClone(s);
  const list = side === "entry" ? next.entry.conditions : next.exit.conditions;
  if (!list) return s;
  const to = index + delta;
  if (to < 0 || to >= list.length) return s;
  [list[index], list[to]] = [list[to], list[index]];
  return next;
}

export interface DiffLine {
  type: "added" | "removed" | "changed";
  text: string;
  before?: string;
}

/** Human-readable diff between two strategies, keyed by rule identity (kind + condition type). */
export function diffStrategies(from: Strategy, to: Strategy): DiffLine[] {
  const key = (r: Rule) =>
    r.kind === "entry_condition" || r.kind === "exit_condition" ? `${r.kind}:${r.condition.type}` : r.kind;
  const index = (s: Strategy) => {
    const m = new Map<string, string>();
    for (const item of strategyToRules(s)) m.set(key(item.rule), describeRule(item.rule, s.timeframe));
    return m;
  };
  const a = index(from);
  const b = index(to);
  const lines: DiffLine[] = [];
  for (const [k, text] of b) {
    const before = a.get(k);
    if (before === undefined) lines.push({ type: "added", text });
    else if (before !== text) lines.push({ type: "changed", text, before });
  }
  for (const [k, text] of a) if (!b.has(k)) lines.push({ type: "removed", text });
  return lines;
}
