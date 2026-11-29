import { z } from "zod";
import { TOKEN_SYMBOLS } from "@/lib/agents/tokens";
import { conditionSchema, TIMEFRAMES, type Strategy } from "@/lib/validation/strategy";

/**
 * A single rule the AI (or the user) can add, update or remove. Each maps onto one field
 * (or one condition) of the Strategy, so changes can be accepted or rejected independently.
 */
export const ruleSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("entry_condition"), condition: conditionSchema }),
  z.object({ kind: z.literal("exit_condition"), condition: conditionSchema }),
  z.object({ kind: z.literal("entry_logic"), logic: z.enum(["ALL", "ANY"]) }),
  z.object({ kind: z.literal("take_profit"), pct: z.number() }),
  z.object({ kind: z.literal("stop_loss"), pct: z.number() }),
  z.object({ kind: z.literal("trailing_stop"), pct: z.number() }),
  z.object({ kind: z.literal("position_size"), pct: z.number() }),
  z.object({ kind: z.literal("max_open_positions"), count: z.number().int() }),
  z.object({ kind: z.literal("max_daily_loss"), pct: z.number() }),
  z.object({ kind: z.literal("max_volatility"), pct: z.number() }),
  z.object({ kind: z.literal("min_volume"), usd: z.number() }),
  z.object({ kind: z.literal("timeframe"), timeframe: z.enum(TIMEFRAMES) }),
  z.object({ kind: z.literal("tokens"), tokens: z.array(z.enum(TOKEN_SYMBOLS)).min(1).max(5) }),
]);

export type Rule = z.infer<typeof ruleSchema>;
export type RuleKind = Rule["kind"];

export const changeSchema = z.object({
  action: z.enum(["add", "update", "remove"]),
  rule: ruleSchema,
  reason: z.string().max(300),
});

export type StrategyChange = z.infer<typeof changeSchema>;

export type RuleGroup = "entry" | "exit" | "risk" | "filter" | "setup";

export const RULE_GROUP: Record<RuleKind, RuleGroup> = {
  entry_condition: "entry",
  entry_logic: "entry",
  exit_condition: "exit",
  take_profit: "exit",
  stop_loss: "exit",
  trailing_stop: "exit",
  position_size: "risk",
  max_open_positions: "risk",
  max_daily_loss: "risk",
  max_volatility: "filter",
  min_volume: "filter",
  timeframe: "setup",
  tokens: "setup",
};

const clone = (s: Strategy): Strategy => structuredClone(s);

function upsertCondition(list: Strategy["entry"]["conditions"], rule: { condition: (typeof list)[number] }) {
  const idx = list.findIndex((c) => c.type === rule.condition.type);
  if (idx === -1) return [...list, rule.condition];
  return list.map((c, i) => (i === idx ? rule.condition : c));
}

/** Pure: returns a new strategy with one change applied. Values are applied as given; clamp afterwards. */
export function applyChange(strategy: Strategy, change: StrategyChange, defaults: Strategy["risk"]): Strategy {
  const s = clone(strategy);
  const { rule, action } = change;
  const remove = action === "remove";

  switch (rule.kind) {
    case "entry_condition":
      s.entry.conditions = remove
        ? s.entry.conditions.filter((c) => c.type !== rule.condition.type)
        : upsertCondition(s.entry.conditions, rule);
      break;
    case "exit_condition": {
      const list = s.exit.conditions ?? [];
      const next = remove ? list.filter((c) => c.type !== rule.condition.type) : upsertCondition(list, rule);
      if (next.length) s.exit.conditions = next;
      else delete s.exit.conditions;
      break;
    }
    case "entry_logic":
      if (!remove) s.entry.logic = rule.logic;
      break;
    case "take_profit":
      if (remove) delete s.exit.takeProfitPct;
      else s.exit.takeProfitPct = rule.pct;
      break;
    case "stop_loss":
      if (remove) delete s.exit.stopLossPct;
      else s.exit.stopLossPct = rule.pct;
      break;
    case "trailing_stop":
      if (remove) delete s.exit.trailingStopPct;
      else s.exit.trailingStopPct = rule.pct;
      break;
    case "position_size":
      s.risk.positionSizePct = remove ? defaults.positionSizePct : rule.pct;
      break;
    case "max_open_positions":
      s.risk.maxOpenPositions = remove ? defaults.maxOpenPositions : rule.count;
      break;
    case "max_daily_loss":
      s.risk.maxDailyLossPct = remove ? defaults.maxDailyLossPct : rule.pct;
      break;
    case "max_volatility":
      if (remove) {
        if (s.filters) delete s.filters.maxVolatilityPct;
      } else s.filters = { ...s.filters, maxVolatilityPct: rule.pct };
      break;
    case "min_volume":
      if (remove) {
        if (s.filters) delete s.filters.minVolumeUsd;
      } else s.filters = { ...s.filters, minVolumeUsd: rule.usd };
      break;
    case "timeframe":
      if (!remove) s.timeframe = rule.timeframe;
      break;
    case "tokens":
      if (!remove) s.tokens = rule.tokens;
      break;
  }
  if (s.filters && Object.keys(s.filters).length === 0) delete s.filters;
  return s;
}
