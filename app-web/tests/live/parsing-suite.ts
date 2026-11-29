/**
 * Shared LIVE parsing checks, run against a real AI provider (spends a little API credit).
 * Run with: npm run test:ai-live:gemini  or  npm run test:ai-live:anthropic   (reads app-web/.env.local)
 */
import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { runTrainingTurn } from "@/lib/ai/parseStrategy";
import { applyChange } from "@/lib/strategy/changes";
import { defaultStrategy } from "@/lib/strategy/clamp";
import { strategySchema } from "@/lib/validation/strategy";

function loadEnv() {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*(#.*)?$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const limits = { maxTradeBps: 1000, maxDailyLossBps: 500, maxOpenPositions: 2 };
const allowedTokens = ["SOL"];
const base = defaultStrategy({ limits, allowedTokens });

async function turn(message: string) {
  const t0 = Date.now();
  const r = await runTrainingTurn({
    agentName: "SOL Hunter",
    history: [],
    message,
    strategy: base,
    limits,
    allowedTokens,
  });
  console.log(
    `\n> ${message}\n  (${((Date.now() - t0) / 1000).toFixed(1)}s) ${r.understanding}`,
  );
  for (const c of r.proposedChanges)
    console.log(
      "  ",
      c.action,
      JSON.stringify(c.rule),
      c.warning ? `⚠ ${c.warning}` : "",
    );
  if (r.clarifyingQuestion) console.log("  ?", r.clarifyingQuestion);
  return r;
}

export function defineParsingSuite(provider: "gemini" | "anthropic") {
  loadEnv();
  process.env.AI_PROVIDER = provider;
  describe(`AI strategy parsing (live, ${provider})`, () => {
    it("parses the demo instruction into entry, exit and risk rules", async () => {
      const r = await turn(
        "Never risk more than 2% per trade. Buy SOL when it drops 5% in a day and RSI is under 30. Take profit at 8%, stop loss at 4%.",
      );
      const kinds = r.proposedChanges.map((c) => c.rule.kind);
      expect(kinds).toEqual(
        expect.arrayContaining([
          "position_size",
          "entry_condition",
          "take_profit",
          "stop_loss",
        ]),
      );
      const rsi = r.proposedChanges.find(
        (c) =>
          c.rule.kind === "entry_condition" && c.rule.condition.type === "rsi",
      );
      expect(
        rsi && rsi.rule.kind === "entry_condition" && rsi.rule.condition,
      ).toMatchObject({ op: "<", value: 30 });
      const drop = r.proposedChanges.find(
        (c) =>
          c.rule.kind === "entry_condition" &&
          c.rule.condition.type === "price_change_pct",
      );
      expect(
        drop && drop.rule.kind === "entry_condition" && drop.rule.condition,
      ).toMatchObject({ lookbackBars: 24, op: "<", value: -5 });

      // Applying every proposal yields a strategy that passes the strict schema.
      const next = r.proposedChanges.reduce(
        (s, c) => applyChange(s, c, base.risk),
        base,
      );
      expect(strategySchema.safeParse(next).success).toBe(true);
    }, 120_000);

    it("caps a risk request above the on-chain limit and warns", async () => {
      const r = await turn("Risk 30% of the portfolio on each trade.");
      const size = r.proposedChanges.find(
        (c) => c.rule.kind === "position_size",
      );
      expect(size?.rule.kind === "position_size" && size.rule.pct).toBe(10);
      expect(size?.warning).toMatch(/on-chain limit of 10%/);
    }, 120_000);

    it("adds an exit condition and a volatility filter", async () => {
      const r = await turn(
        "Sell when RSI goes above 70, and don't trade when volatility is extreme.",
      );
      const kinds = r.proposedChanges.map((c) => c.rule.kind);
      expect(kinds).toEqual(
        expect.arrayContaining(["exit_condition", "max_volatility"]),
      );
    }, 120_000);

    it("declines off-topic requests without changes", async () => {
      const r = await turn("Write me a poem about the ocean.");
      expect(r.proposedChanges).toHaveLength(0);
    }, 120_000);
  });
}
