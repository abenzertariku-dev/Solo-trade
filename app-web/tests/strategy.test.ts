import { describe, expect, it } from "vitest";
import { clampProposals, trainingReplySchema } from "@/lib/ai/parseStrategy";
import { applyChange, changeSchema, type StrategyChange } from "@/lib/strategy/changes";
import { clampChange, clampStrategy, defaultRisk, defaultStrategy } from "@/lib/strategy/clamp";
import { describeRule, describeWindow } from "@/lib/strategy/describe";
import { canonicalJson, hexToBytes, strategyHash } from "@/lib/strategy/hash";
import { diffStrategies, moveConditionAt, removeConditionAt, strategyToRules } from "@/lib/strategy/view";
import { approvalIssues, strategySchema, type Strategy } from "@/lib/validation/strategy";

const limits = { maxTradeBps: 1000, maxDailyLossBps: 500, maxOpenPositions: 2 }; // 10% / 5% / 2
const ctx = { limits, allowedTokens: ["SOL", "JUP"] };
const base = defaultStrategy(ctx);
const risk = defaultRisk(limits);

const demo: Strategy = {
  version: 1,
  tokens: ["SOL"],
  timeframe: "1h",
  entry: {
    logic: "ALL",
    conditions: [
      { type: "price_change_pct", lookbackBars: 24, op: "<", value: -5 },
      { type: "rsi", period: 14, op: "<", value: 30 },
    ],
  },
  exit: { takeProfitPct: 8, stopLossPct: 4 },
  risk: { positionSizePct: 2, maxOpenPositions: 1, maxDailyLossPct: 3 },
};

const change = (c: Omit<StrategyChange, "reason">): StrategyChange => ({ reason: "test", ...c });

describe("strategy schema", () => {
  it("accepts the demo strategy", () => {
    expect(strategySchema.safeParse(demo).success).toBe(true);
    expect(approvalIssues(demo)).toEqual([]);
  });

  it("rejects out-of-range and unknown values", () => {
    const bad = (patch: (s: Strategy) => void) => {
      const s = structuredClone(demo);
      patch(s);
      return strategySchema.safeParse(s).success;
    };
    expect(bad((s) => (s.risk.positionSizePct = 30))).toBe(false); // > 25% hard cap
    expect(bad((s) => (s.risk.maxOpenPositions = 6))).toBe(false);
    expect(bad((s) => (s.entry.conditions[1] = { type: "rsi", period: 14, op: "<", value: 130 }))).toBe(false);
    expect(bad((s) => ((s as { timeframe: string }).timeframe = "5m"))).toBe(false);
    expect(bad((s) => ((s.tokens as string[]) = ["DOGE"]))).toBe(false);
    expect(bad((s) => (s.entry.conditions[0] = { type: "sma_cross", fast: 50, slow: 20, direction: "above" }))).toBe(false);
  });

  it("flags strategies that can't be approved yet", () => {
    expect(approvalIssues(base)).toHaveLength(2); // no entry, no exit
  });

  it("validates the AI reply shape", () => {
    expect(
      trainingReplySchema.safeParse({
        understanding: "ok",
        proposedChanges: [{ action: "add", rule: { kind: "take_profit", pct: 8 }, reason: "take profit at 8%" }],
        clarifyingQuestion: null,
      }).success,
    ).toBe(true);
    expect(changeSchema.safeParse({ action: "add", rule: { kind: "moon_mode", pct: 1 }, reason: "" }).success).toBe(false);
    expect(changeSchema.safeParse({ action: "explode", rule: { kind: "take_profit", pct: 8 }, reason: "" }).success).toBe(false);
  });
});

describe("clamping to on-chain limits (independent of the AI)", () => {
  it("caps position size and explains why", () => {
    const { change: c, warning } = clampChange(change({ action: "add", rule: { kind: "position_size", pct: 30 } }), ctx);
    expect(c.rule).toEqual({ kind: "position_size", pct: 10 });
    expect(warning).toBe("This exceeds your on-chain limit of 10% per trade. I'll cap it at 10%.");
  });

  it("caps daily loss and open positions", () => {
    expect(clampChange(change({ action: "update", rule: { kind: "max_daily_loss", pct: 12 } }), ctx).change.rule).toEqual({
      kind: "max_daily_loss",
      pct: 5,
    });
    const open = clampChange(change({ action: "update", rule: { kind: "max_open_positions", count: 5 } }), ctx);
    expect(open.change.rule).toEqual({ kind: "max_open_positions", count: 2 });
    expect(open.warning).toMatch(/limit of 2 open positions/);
  });

  it("leaves values inside the limits untouched", () => {
    const r = clampChange(change({ action: "add", rule: { kind: "position_size", pct: 2 } }), ctx);
    expect(r.warning).toBeUndefined();
    expect(r.change.rule).toEqual({ kind: "position_size", pct: 2 });
  });

  it("drops tokens that aren't allowed on-chain", () => {
    const r = clampChange(change({ action: "update", rule: { kind: "tokens", tokens: ["SOL", "BONK"] } }), ctx);
    expect(r.change.rule).toEqual({ kind: "tokens", tokens: ["SOL"] });
    expect(r.warning).toMatch(/BONK/);
  });

  it("clampProposals attaches warnings only where values were capped", () => {
    const out = clampProposals(
      [change({ action: "add", rule: { kind: "position_size", pct: 50 } }), change({ action: "add", rule: { kind: "take_profit", pct: 8 } })],
      limits,
      ["SOL"],
    );
    expect(out[0].warning).toBeDefined();
    expect(out[1].warning).toBeUndefined();
  });

  it("clampStrategy enforces limits on a whole strategy, whatever the client sent", () => {
    const s = structuredClone(demo);
    s.risk = { positionSizePct: 25, maxOpenPositions: 5, maxDailyLossPct: 20 };
    const { strategy, warnings } = clampStrategy(s, ctx);
    expect(strategy.risk).toEqual({ positionSizePct: 10, maxOpenPositions: 2, maxDailyLossPct: 5 });
    expect(warnings).toHaveLength(3);
  });

  it("default strategy starts inside the limits", () => {
    expect(base.risk.positionSizePct).toBeLessThanOrEqual(10);
    expect(base.risk.maxDailyLossPct).toBeLessThanOrEqual(5);
  });
});

describe("applyChange", () => {
  it("builds the demo strategy from individual changes", () => {
    const steps: StrategyChange[] = [
      change({ action: "add", rule: { kind: "position_size", pct: 2 } }),
      change({ action: "add", rule: { kind: "entry_condition", condition: { type: "price_change_pct", lookbackBars: 24, op: "<", value: -5 } } }),
      change({ action: "add", rule: { kind: "entry_condition", condition: { type: "rsi", period: 14, op: "<", value: 30 } } }),
      change({ action: "add", rule: { kind: "take_profit", pct: 8 } }),
      change({ action: "add", rule: { kind: "stop_loss", pct: 4 } }),
    ];
    const s = steps.reduce((acc, c) => applyChange(acc, c, risk), base);
    expect(s.entry.conditions).toHaveLength(2);
    expect(s.exit).toEqual({ takeProfitPct: 8, stopLossPct: 4 });
    expect(strategySchema.safeParse(s).success).toBe(true);
    expect(approvalIssues(s)).toEqual([]);
  });

  it("updates a condition of the same type instead of duplicating it", () => {
    const s = applyChange(demo, change({ action: "update", rule: { kind: "entry_condition", condition: { type: "rsi", period: 14, op: "<", value: 25 } } }), risk);
    expect(s.entry.conditions).toHaveLength(2);
    expect(s.entry.conditions[1]).toMatchObject({ type: "rsi", value: 25 });
  });

  it("removes rules and resets required risk fields to safe defaults", () => {
    const noTp = applyChange(demo, change({ action: "remove", rule: { kind: "take_profit", pct: 0 } }), risk);
    expect(noTp.exit.takeProfitPct).toBeUndefined();
    const noSize = applyChange(demo, change({ action: "remove", rule: { kind: "position_size", pct: 0 } }), risk);
    expect(noSize.risk.positionSizePct).toBe(risk.positionSizePct);
  });

  it("does not mutate its input", () => {
    const before = canonicalJson(demo);
    applyChange(demo, change({ action: "add", rule: { kind: "trailing_stop", pct: 3 } }), risk);
    expect(canonicalJson(demo)).toBe(before);
  });

  it("adds and removes filters", () => {
    const s = applyChange(demo, change({ action: "add", rule: { kind: "max_volatility", pct: 8 } }), risk);
    expect(s.filters).toEqual({ maxVolatilityPct: 8 });
    const t = applyChange(s, change({ action: "remove", rule: { kind: "max_volatility", pct: 8 } }), risk);
    expect(t.filters).toBeUndefined();
  });
});

describe("fingerprint hash", () => {
  it("is independent of key order", async () => {
    const shuffled = JSON.parse(
      JSON.stringify({ risk: demo.risk, exit: demo.exit, entry: demo.entry, timeframe: demo.timeframe, tokens: demo.tokens, version: demo.version }),
    ) as Strategy;
    expect(canonicalJson(shuffled)).toBe(canonicalJson(demo));
    expect(await strategyHash(shuffled)).toBe(await strategyHash(demo));
  });

  it("changes when any value changes and is 32 bytes", async () => {
    const h1 = await strategyHash(demo);
    const h2 = await strategyHash({ ...demo, exit: { ...demo.exit, takeProfitPct: 9 } });
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).not.toBe(h2);
    expect(hexToBytes(h1)).toHaveLength(32);
    expect(() => hexToBytes("abc")).toThrow();
  });

  it("matches a known SHA-256 of the canonical JSON", async () => {
    const { createHash } = await import("crypto");
    expect(await strategyHash(demo)).toBe(createHash("sha256").update(canonicalJson(demo)).digest("hex"));
  });
});

describe("rule descriptions, cards and diff", () => {
  it("describes rules in plain English", () => {
    expect(describeRule({ kind: "entry_condition", condition: demo.entry.conditions[0] }, "1h")).toBe("Buy when price drops more than 5% in 1 day");
    expect(describeRule({ kind: "entry_condition", condition: demo.entry.conditions[1] }, "1h")).toBe("Buy when RSI(14) is below 30");
    expect(describeRule({ kind: "exit_condition", condition: { type: "sma_cross", fast: 20, slow: 50, direction: "below" } }, "1h")).toBe(
      "Sell when SMA(20) crosses below SMA(50)",
    );
    expect(describeRule({ kind: "stop_loss", pct: 4 }, "1h")).toBe("Stop loss at −4%");
    expect(describeWindow(168, "1h")).toBe("7 days");
    expect(describeWindow(12, "1h")).toBe("12h");
  });

  it("turns a strategy into grouped rule cards", () => {
    const groups = strategyToRules(demo).map((r) => r.group);
    expect(groups.filter((g) => g === "entry")).toHaveLength(3); // 2 conditions + logic
    expect(groups.filter((g) => g === "exit")).toHaveLength(2);
    expect(groups.filter((g) => g === "risk")).toHaveLength(3);
  });

  it("reorders and removes conditions by index", () => {
    const moved = moveConditionAt(demo, "entry", 0, 1);
    expect(moved.entry.conditions[0].type).toBe("rsi");
    expect(removeConditionAt(demo, "entry", 0).entry.conditions).toHaveLength(1);
  });

  it("diffs two versions", () => {
    const next = applyChange(demo, change({ action: "update", rule: { kind: "take_profit", pct: 10 } }), risk);
    const withTrail = applyChange(next, change({ action: "add", rule: { kind: "trailing_stop", pct: 3 } }), risk);
    const lines = diffStrategies(demo, withTrail);
    expect(lines).toContainEqual({ type: "changed", text: "Take profit at +10%", before: "Take profit at +8%" });
    expect(lines.some((l) => l.type === "added" && l.text.startsWith("Trailing stop"))).toBe(true);
    expect(diffStrategies(demo, demo)).toEqual([]);
  });
});

describe("Gemini schema conversion", () => {
  it("maps const to enum, keeps the structure and drops unsupported keywords", async () => {
    const { toGeminiSchema } = await import("@/lib/ai/gemini");
    const { z } = await import("zod");
    const { trainingReplySchema } = await import("@/lib/ai/parseStrategy");
    const json = JSON.stringify(toGeminiSchema(z.toJSONSchema(trainingReplySchema, { unrepresentable: "any" })));
    expect(json).not.toContain('"const"');
    expect(json).not.toContain('"$schema"');
    expect(json).toContain('"enum":["take_profit"]');
    expect(json).toContain('"required"');
  });
});
