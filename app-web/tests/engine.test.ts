import { describe, expect, it } from "vitest";
import { runBacktest } from "@/lib/engine/backtest";
import { pctChange, rsi, sma, volatility, ema } from "@/lib/engine/indicators";
import { maxDrawdownPct, profitFactor } from "@/lib/engine/metrics";
import { checkEntry } from "@/lib/engine/risk";
import { buildSeries, entrySignal } from "@/lib/engine/strategyRunner";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/validation/strategy";

const H = 3_600_000;
const T0 = Date.UTC(2026, 0, 1);
/** Candles from [o, h, l, c] tuples, one hour apart. */
const bars = (rows: [number, number, number, number][], start = T0): Candle[] =>
  rows.map(([o, h, l, c], i) => ({ t: start + i * H, o, h, l, c, v: 1_000_000 }));

const strat = (over: Partial<Strategy> = {}): Strategy => ({
  version: 1,
  tokens: ["SOL"],
  timeframe: "1h",
  entry: { logic: "ALL", conditions: [{ type: "price_change_pct", lookbackBars: 1, op: "<", value: -5 }] },
  exit: { takeProfitPct: 10, stopLossPct: 5 },
  risk: { positionSizePct: 10, maxOpenPositions: 1, maxDailyLossPct: 20 },
  ...over,
});
const params = { initialBalance: 10_000, feePct: 0.1, slippagePct: 0 };

describe("indicators (known answers)", () => {
  it("SMA", () => {
    expect(sma([1, 2, 3, 4, 5], 3).slice(2)).toEqual([2, 3, 4]);
    expect(Number.isNaN(sma([1, 2, 3], 3)[1])).toBe(true);
  });

  it("EMA seeds with the SMA", () => {
    const e = ema([1, 2, 3, 4, 5], 3);
    expect(e[2]).toBe(2);
    expect(e[3]).toBeCloseTo(3, 10); // 4*0.5 + 2*0.5
    expect(e[4]).toBeCloseTo(4, 10);
  });

  it("RSI(14) matches Wilder's worked example", () => {
    // Classic RSI example data (StockCharts "RSI" tutorial). Expected values are exact Wilder RSI,
    // computed independently; StockCharts' table shows 70.53, 66.32, ... because it rounds averages.
    const closes = [
      44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.0, 46.03, 46.41,
      46.22, 45.64,
    ];
    const r = rsi(closes, 14);
    expect(Number.isNaN(r[13])).toBe(true);
    const expected = [70.46, 66.25, 66.48, 69.35, 66.29, 57.92];
    expected.forEach((v, k) => expect(r[14 + k]).toBeCloseTo(v, 2));
    expect(Math.abs(r[14] - 70.53)).toBeLessThan(0.1); // within rounding of the published table
  });

  it("RSI bounds: only gains -> 100, only losses -> 0", () => {
    expect(rsi([1, 2, 3, 4, 5, 6], 3)[5]).toBe(100);
    expect(rsi([6, 5, 4, 3, 2, 1], 3)[5]).toBe(0);
  });

  it("% change and volatility", () => {
    const pc = pctChange([100, 110, 99], 1);
    expect(pc[1]).toBeCloseTo(10, 10);
    expect(pc[2]).toBeCloseTo(-10, 10);
    expect(pctChange([100, 110, 99], 2)[2]).toBeCloseTo(-1, 10);
    // returns +10%, -10% -> mean 0, population stdev 10
    expect(volatility([100, 110, 99], 2)[2]).toBeCloseTo(10, 10);
  });
});

describe("signals use data up to bar i only", () => {
  it("entry reasons quote actual values", () => {
    const c = bars([
      [100, 100, 100, 100],
      [100, 100, 94, 94],
    ]);
    const sig = entrySignal(strat(), buildSeries(c), 1);
    expect(sig.action).toBe("buy");
    expect(sig.reasons[0]).toBe("price −6.0% in 1h");
  });
});

describe("backtest engine", () => {
  it("matches a hand-computed take-profit trade (fees, fills on next open)", () => {
    const c = bars([
      [100, 100, 100, 100],
      [100, 100, 94, 94], // -6% -> signal at close
      [95, 105, 95, 104], // fill at open 95; TP 104.5 touched by high 105
      [104, 104, 104, 104],
    ]);
    const r = runBacktest(c, strat(), params);
    expect(r.trades).toHaveLength(1);
    const t = r.trades[0];
    const qty = 999 / 95; // $1,000 notional (10%), $1 entry fee
    expect(t.entryPrice).toBe(95);
    expect(t.entryTime).toBe(c[2].t);
    expect(t.exitPrice).toBeCloseTo(104.5, 10);
    expect(t.qty).toBeCloseTo(qty, 10);
    const proceeds = qty * 104.5 * 0.999;
    expect(t.pnl).toBeCloseTo(proceeds - 1000, 8);
    expect(r.metrics.finalBalance).toBeCloseTo(9000 + proceeds, 8);
    expect(t.reasonIn).toMatch(/price −6\.0% in 1h/);
    expect(t.reasonOut).toBe("Take profit hit (+10%)");
  });

  it("assumes the stop hits first when a bar touches both stop and target", () => {
    const c = bars([
      [100, 100, 100, 100],
      [100, 100, 94, 94],
      [95, 106, 89, 100], // SL 90.25 and TP 104.5 both inside the range
      [100, 100, 100, 100],
    ]);
    const t = runBacktest(c, strat(), params).trades[0];
    expect(t.exitPrice).toBeCloseTo(95 * 0.95, 10);
    expect(t.reasonOut).toMatch(/Stop loss/);
  });

  it("fills a gap through the stop at the open, not the stop price", () => {
    const c = bars([
      [100, 100, 100, 100],
      [100, 100, 94, 94],
      [95, 96, 95, 95.5],
      [80, 82, 79, 81], // gaps below the 90.25 stop
    ]);
    expect(runBacktest(c, strat(), params).trades[0].exitPrice).toBe(80);
  });

  it("charges fees and slippage on both sides", () => {
    const c = bars([
      [100, 100, 100, 100],
      [100, 100, 94, 94],
      [95, 95, 95, 95],
      [95, 95, 95, 95],
    ]);
    const r = runBacktest(c, strat({ exit: { takeProfitPct: 50, stopLossPct: 50 } }), { initialBalance: 10_000, feePct: 0.1, slippagePct: 0.05 });
    const t = r.trades[0];
    expect(t.entryPrice).toBeCloseTo(95 * 1.0005, 10);
    expect(t.exitPrice).toBeCloseTo(95 * 0.9995, 10); // closed at end of test
    expect(t.pnl).toBeLessThan(0); // flat price -> pay fees + slippage
    expect(t.reasonOut).toBe("Closed at end of backtest");
  });

  it("has no look-ahead: results up to bar k don't change when later bars change", () => {
    const base: [number, number, number, number][] = [
      [100, 100, 100, 100],
      [100, 100, 94, 94],
      [95, 99, 95, 98],
      [98, 99, 97, 97],
      [97, 98, 96, 96],
    ];
    const a = runBacktest(bars([...base, [96, 200, 96, 200]]), strat(), params);
    const b = runBacktest(bars([...base, [96, 96, 10, 10]]), strat(), params);
    const prefix = (r: typeof a) => r.curve.slice(0, base.length).map((p) => p.equity);
    expect(prefix(a)).toEqual(prefix(b));
  });

  it("computes buy-and-hold for comparison", () => {
    const c = bars([
      [100, 100, 100, 100],
      [100, 110, 100, 110],
    ]);
    const r = runBacktest(c, strat(), { initialBalance: 1000, feePct: 0, slippagePct: 0 });
    expect(r.metrics.buyHoldReturnPct).toBeCloseTo(10, 10);
    expect(r.metrics.trades).toBe(0);
  });
});

describe("risk engine", () => {
  const s = strat({ risk: { positionSizePct: 25, maxOpenPositions: 3, maxDailyLossPct: 5 } });

  it("caps position size to the on-chain limit, not just the strategy", () => {
    const d = checkEntry({ openPositions: 0, equity: 10_000, dayStartEquity: 10_000 }, 10_000, s, {
      maxTradeBps: 200,
      maxDailyLossBps: 500,
      maxOpenPositions: 3,
    });
    expect(d.notional).toBe(200); // 2% on-chain cap beats 25% in the strategy
  });

  it("blocks new entries after the daily loss limit (lockout)", () => {
    const d = checkEntry({ openPositions: 0, equity: 9_400, dayStartEquity: 10_000 }, 9_400, s);
    expect(d.allowed).toBe(false);
    expect(d.reason).toMatch(/daily loss limit hit/);
  });

  it("blocks when max open positions is reached", () => {
    const d = checkEntry({ openPositions: 1, equity: 10_000, dayStartEquity: 10_000 }, 10_000, s, {
      maxTradeBps: 2500,
      maxDailyLossBps: 2000,
      maxOpenPositions: 1,
    });
    expect(d.reason).toMatch(/max open positions \(1\)/);
  });

  it("the backtester records blocked entries instead of trading through the lockout", () => {
    // Day 1: a losing trade (stop), then another entry signal the same day is blocked by the 1% daily loss limit.
    const c = bars([
      [100, 100, 100, 100],
      [100, 100, 94, 94], // signal
      [95, 95, 80, 85], // fill 95, stop 90.25 -> big loss on a 25% position
      [85, 85, 79, 79], // -7% -> signal again
      [80, 80, 80, 80],
    ]);
    const r = runBacktest(c, strat({ risk: { positionSizePct: 25, maxOpenPositions: 1, maxDailyLossPct: 1 } }), params);
    expect(r.trades).toHaveLength(1);
    expect(r.riskBlocks).toBeGreaterThan(0);
    expect(r.events.some((e) => /daily loss limit/.test(e.reason))).toBe(true);
  });
});

describe("metrics", () => {
  it("max drawdown", () => {
    expect(maxDrawdownPct([100, 120, 90, 130])).toBeCloseTo(25, 10);
    expect(maxDrawdownPct([100, 101, 102])).toBe(0);
  });

  it("profit factor (null when there are no losses)", () => {
    const t = (pnl: number) => ({ pnl }) as never;
    expect(profitFactor([t(30), t(-10), t(-5)])).toBe(2);
    expect(profitFactor([t(30)])).toBeNull();
  });
});

describe("paper engine", () => {
  it("matches the backtest bar for bar, but leaves open positions open", async () => {
    const { simulatePaper } = await import("@/lib/engine/paper");
    const c = bars([
      [100, 100, 100, 100],
      [100, 100, 94, 94],
      [95, 99, 95, 98], // fill at 95, still open
      [98, 99, 97, 97],
    ]);
    const paper = simulatePaper(c, 0, strat(), params);
    const bt = runBacktest(c, strat(), params);
    expect(paper.openPositions).toHaveLength(1);
    expect(paper.trades).toHaveLength(0);
    expect(paper.balance).toBeCloseTo(paper.cash + paper.openPositions[0].qty * 97, 8);
    expect(paper.equity.map((e) => e.equity).slice(0, 3)).toEqual(bt.curve.map((p) => p.equity).slice(0, 3));
  });
});
