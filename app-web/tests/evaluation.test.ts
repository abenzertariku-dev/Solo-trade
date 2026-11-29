import { describe, expect, it } from "vitest";
import { evaluate, riskViolations, toOnchainMetrics } from "@/lib/evaluation/evaluate";
import type { Metrics } from "@/lib/engine/metrics";
import type { Trade } from "@/lib/engine/simulator";

const limits = { maxTradeBps: 1000, maxDailyLossBps: 500, maxOpenPositions: 2 };
const metrics = (over: Partial<Metrics> = {}): Metrics => ({
  totalReturnPct: 12.345, buyHoldReturnPct: 5, trades: 14, winRatePct: 57, maxDrawdownPct: 8.001,
  profitFactor: 1.678, avgWinPct: 3, avgLossPct: -2, sharpe: 1.2, finalBalance: 11234, feesPaid: 30, ...over,
});
const trade = (id: number, entry: number, exit: number, notional: number, pnl = 10): Trade => ({
  id, side: "long", qty: notional / 100, entryTime: entry, exitTime: exit, entryPrice: 100, exitPrice: 101, pnl, pnlPct: 1, fees: 0.2, reasonIn: "x", reasonOut: "y",
});
const run = (m: Metrics, trades: Trade[] = [trade(1, 0, 10, 900)], days = 90) => ({ id: "r", days, token: "SOL", initialBalance: 10_000, metrics: m, trades });

describe("evaluation", () => {
  it("passes when every criterion is met", () => {
    const r = evaluate({ strategyVersion: 2, fingerprintMatches: true, run: run(metrics()), limits });
    expect(r.passed).toBe(true);
    expect(r.remaining).toEqual([]);
    expect(r.riskScore).toBe("Medium"); // 10% per trade is not "Low"
  });

  it("lists each failing criterion with its value", () => {
    const r = evaluate({ strategyVersion: 2, fingerprintMatches: false, run: run(metrics({ trades: 6, maxDrawdownPct: 25, profitFactor: 0.9 }), undefined, 30), limits });
    const failed = r.criteria.filter((c) => !c.passed).map((c) => c.id);
    expect(failed).toEqual(["backtest", "trades", "drawdown", "profit_factor", "fingerprint"]);
    expect(r.passed).toBe(false);
    expect(r.riskScore).toBe("High");
    expect(r.remaining[0]).toMatch(/30 days/);
  });

  it("fails cleanly without any backtest", () => {
    const r = evaluate({ strategyVersion: null, fingerprintMatches: false, run: null, limits });
    expect(r.passed).toBe(false);
    expect(r.onchain).toBeNull();
  });

  it("treats no losing trades as infinite profit factor", () => {
    const r = evaluate({ strategyVersion: 1, fingerprintMatches: true, run: run(metrics({ profitFactor: null })), limits });
    expect(r.criteria.find((c) => c.id === "profit_factor")?.passed).toBe(true);
    expect(r.onchain?.profitFactorX100).toBe(65535);
  });

  it("converts metrics for the program (bps, rounding drawdown up)", () => {
    expect(toOnchainMetrics(metrics())).toEqual({ trades: 14, returnBps: 1235, maxDrawdownBps: 801, profitFactorX100: 167 });
    expect(toOnchainMetrics(metrics({ totalReturnPct: -3.21 })).returnBps).toBe(-321);
  });

  it("detects oversized positions and too many concurrent positions", () => {
    expect(riskViolations([trade(1, 0, 10, 900)], 10_000, limits)).toEqual([]);
    expect(riskViolations([trade(1, 0, 10, 1500)], 10_000, limits)[0]).toMatch(/cap/);
    const three = [trade(1, 0, 50, 500), trade(2, 5, 50, 500), trade(3, 6, 50, 500)];
    expect(riskViolations(three, 10_000, limits).some((v) => /3 positions open at once/.test(v))).toBe(true);
    const r = evaluate({ strategyVersion: 1, fingerprintMatches: true, run: run(metrics(), [trade(1, 0, 10, 1500)]), limits });
    expect(r.criteria.find((c) => c.id === "risk")?.passed).toBe(false);
  });
});
