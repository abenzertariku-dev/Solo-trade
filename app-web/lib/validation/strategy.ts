import { z } from "zod";
import { TOKEN_SYMBOLS } from "@/lib/agents/tokens";

/** Strict, validated trading strategy. This is the only shape the engine runs and the chain fingerprints. */

const op = z.enum([">", "<"]);
const lookback = z.number().int().min(1).max(500);
const period = z.number().int().min(2).max(200);

export const conditionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("price_change_pct"), lookbackBars: lookback, op, value: z.number().min(-99).max(1000) }),
  z.object({ type: z.literal("rsi"), period, op, value: z.number().min(0).max(100) }),
  z
    .object({
      type: z.literal("sma_cross"),
      fast: period,
      slow: period,
      direction: z.enum(["above", "below"]),
    })
    .refine((c) => c.fast < c.slow, "Fast SMA period must be shorter than slow"),
  z.object({ type: z.literal("price_vs_sma"), period, op }),
  z.object({ type: z.literal("volume_change_pct"), lookbackBars: lookback, op, value: z.number().min(-100).max(10000) }),
  z.object({ type: z.literal("volatility_pct"), lookbackBars: lookback, op, value: z.number().min(0).max(100) }),
]);

export type Condition = z.infer<typeof conditionSchema>;
export type ConditionType = Condition["type"];
export const CONDITION_TYPES: ConditionType[] = [
  "price_change_pct",
  "rsi",
  "sma_cross",
  "price_vs_sma",
  "volume_change_pct",
  "volatility_pct",
];

export const TIMEFRAMES = ["1h", "4h", "1d"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export const strategySchema = z.object({
  version: z.number().int().min(0),
  tokens: z.array(z.enum(TOKEN_SYMBOLS)).min(1).max(5),
  timeframe: z.enum(TIMEFRAMES),
  entry: z.object({
    logic: z.enum(["ALL", "ANY"]),
    conditions: z.array(conditionSchema).max(8),
  }),
  exit: z.object({
    takeProfitPct: z.number().min(0.1).max(500).optional(),
    stopLossPct: z.number().min(0.1).max(90).optional(),
    trailingStopPct: z.number().min(0.1).max(90).optional(),
    conditions: z.array(conditionSchema).max(8).optional(),
  }),
  risk: z.object({
    positionSizePct: z.number().min(0.1).max(25),
    maxOpenPositions: z.number().int().min(1).max(5),
    maxDailyLossPct: z.number().min(0.5).max(20),
  }),
  filters: z
    .object({
      maxVolatilityPct: z.number().min(0.1).max(100).optional(),
      minVolumeUsd: z.number().min(0).optional(),
    })
    .optional(),
});

export type Strategy = z.infer<typeof strategySchema>;

/** Things a strategy needs before it can be approved and fingerprinted on-chain. */
export function approvalIssues(s: Strategy): string[] {
  const issues: string[] = [];
  if (s.entry.conditions.length === 0) issues.push("Add at least one entry rule (when to buy).");
  const hasExit =
    s.exit.takeProfitPct !== undefined ||
    s.exit.stopLossPct !== undefined ||
    s.exit.trailingStopPct !== undefined ||
    (s.exit.conditions?.length ?? 0) > 0;
  if (!hasExit) issues.push("Add an exit: take profit, stop loss, trailing stop or an exit condition.");
  return issues;
}
