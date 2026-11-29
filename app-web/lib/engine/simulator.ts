import type { AgentLimits } from "@/lib/agents/limits";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/validation/strategy";
import { checkEntry } from "./risk";
import { buildSeries, entrySignal, exitSignal, filterBlock, type Series } from "./strategyRunner";

/**
 * Bar-by-bar long-only spot simulator shared by backtests and paper trading.
 *
 * Execution model (no look-ahead):
 *  - Signals are evaluated on the CLOSE of bar i, using data up to bar i only.
 *  - Orders from those signals fill at the OPEN of bar i+1, with slippage against you.
 *  - Stop loss / trailing stop / take profit are checked inside each bar with its high/low.
 *    If a bar touches both the stop and the target, the STOP is assumed to hit first.
 *    If a bar gaps through a level, the fill is at the open.
 *  - Fees are charged on the notional of every fill (entry and exit).
 *  - A new position opens only when the entry signal turns on (or when flat), so one long
 *    signal doesn't stack every position at once.
 */

export interface SimParams {
  initialBalance: number;
  feePct: number;
  slippagePct: number;
}

export interface Position {
  id: number;
  entryTime: number;
  entryPrice: number;
  qty: number;
  cost: number; // cash spent incl. entry fee
  peak: number; // highest high seen since entry (for trailing stops)
  reasonIn: string;
}

export interface Trade {
  id: number;
  side: "long";
  qty: number;
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  pnlPct: number;
  fees: number;
  reasonIn: string;
  reasonOut: string;
}

export interface EquityPoint {
  t: number;
  equity: number;
}

export interface SimEvent {
  t: number;
  kind: "blocked" | "filtered";
  reason: string;
}

export interface SimState {
  cash: number;
  positions: Position[];
  trades: Trade[];
  equity: EquityPoint[];
  events: SimEvent[];
  nextId: number;
  dayKey: number;
  dayStartEquity: number;
  prevEntryOn: boolean;
  pendingEntry: { reasons: string[] } | null;
  pendingExit: { reasons: string[] } | null;
}

export function initialState(p: SimParams): SimState {
  return {
    cash: p.initialBalance,
    positions: [],
    trades: [],
    equity: [],
    events: [],
    nextId: 1,
    dayKey: -1,
    dayStartEquity: p.initialBalance,
    prevEntryOn: false,
    pendingEntry: null,
    pendingExit: null,
  };
}

const dayOf = (t: number) => Math.floor(t / 86_400_000);

export function markEquity(state: SimState, price: number): number {
  return state.cash + state.positions.reduce((sum, p) => sum + p.qty * price, 0);
}

function closePosition(state: SimState, pos: Position, rawPrice: number, t: number, reasonOut: string, p: SimParams) {
  const exitPrice = rawPrice * (1 - p.slippagePct / 100);
  const gross = pos.qty * exitPrice;
  const fee = (gross * p.feePct) / 100;
  const proceeds = gross - fee;
  state.cash += proceeds;
  const pnl = proceeds - pos.cost;
  state.trades.push({
    id: pos.id,
    side: "long",
    qty: pos.qty,
    entryTime: pos.entryTime,
    exitTime: t,
    entryPrice: pos.entryPrice,
    exitPrice,
    pnl,
    pnlPct: (pnl / pos.cost) * 100,
    fees: pos.cost - pos.qty * pos.entryPrice + fee,
    reasonIn: pos.reasonIn,
    reasonOut,
  });
  state.positions = state.positions.filter((x) => x.id !== pos.id);
}

/** Processes bar i (candles[0..i] are known). Mutates and returns state. */
export function stepBar(
  state: SimState,
  candles: Candle[],
  i: number,
  strategy: Strategy,
  p: SimParams,
  series: Series,
  limits?: AgentLimits,
): SimState {
  const bar = candles[i];

  // New UTC day: the daily-loss budget resets from the previous close.
  if (dayOf(bar.t) !== state.dayKey) {
    state.dayKey = dayOf(bar.t);
    state.dayStartEquity = i > 0 ? markEquity(state, candles[i - 1].c) : state.cash;
  }

  // 1) Fills at this bar's open from signals on the previous close.
  if (state.pendingExit) {
    const reason = state.pendingExit.reasons.join(" and ");
    for (const pos of [...state.positions]) closePosition(state, pos, bar.o, bar.t, `Exit signal: ${reason}`, p);
    state.pendingExit = null;
  }
  if (state.pendingEntry) {
    const equityAtOpen = markEquity(state, bar.o);
    const decision = checkEntry(
      { openPositions: state.positions.length, equity: equityAtOpen, dayStartEquity: state.dayStartEquity },
      state.cash,
      strategy,
      limits,
    );
    if (decision.allowed) {
      const price = bar.o * (1 + p.slippagePct / 100);
      const fee = (decision.notional * p.feePct) / 100;
      const qty = (decision.notional - fee) / price;
      state.cash -= decision.notional;
      state.positions.push({
        id: state.nextId++,
        entryTime: bar.t,
        entryPrice: price,
        qty,
        cost: decision.notional,
        peak: bar.o,
        reasonIn: state.pendingEntry.reasons.join(" and "),
      });
    } else {
      state.events.push({ t: bar.t, kind: "blocked", reason: decision.reason ?? "blocked" });
    }
    state.pendingEntry = null;
  }

  // 2) Intrabar stop / target checks for every open position (stop first if both touch).
  const { stopLossPct, takeProfitPct, trailingStopPct } = strategy.exit;
  for (const pos of [...state.positions]) {
    const stops: { price: number; label: string }[] = [];
    if (stopLossPct !== undefined) stops.push({ price: pos.entryPrice * (1 - stopLossPct / 100), label: `Stop loss hit (−${stopLossPct}%)` });
    if (trailingStopPct !== undefined) stops.push({ price: pos.peak * (1 - trailingStopPct / 100), label: `Trailing stop hit (${trailingStopPct}% below high)` });
    const stop = stops.sort((a, b) => b.price - a.price)[0];
    const target = takeProfitPct !== undefined ? pos.entryPrice * (1 + takeProfitPct / 100) : undefined;

    if (stop && bar.l <= stop.price) {
      closePosition(state, pos, Math.min(bar.o, stop.price), bar.t, stop.label, p);
    } else if (target !== undefined && bar.h >= target) {
      closePosition(state, pos, Math.max(bar.o, target), bar.t, `Take profit hit (+${takeProfitPct}%)`, p);
    } else {
      pos.peak = Math.max(pos.peak, bar.h);
    }
  }

  // 3) Signals on this bar's close, to fill at the next open.
  const equity = markEquity(state, bar.c);
  if (state.positions.length > 0) {
    const exit = exitSignal(strategy, series, i);
    if (exit.action === "sell") state.pendingExit = { reasons: exit.reasons };
  }
  const entry = entrySignal(strategy, series, i);
  const entryOn = entry.action === "buy";
  if (entryOn && !state.pendingExit && (state.positions.length === 0 || !state.prevEntryOn)) {
    const blocked = filterBlock(strategy, series, candles, i);
    const risk = checkEntry(
      { openPositions: state.positions.length, equity, dayStartEquity: state.dayStartEquity },
      state.cash,
      strategy,
      limits,
    );
    if (blocked) state.events.push({ t: bar.t, kind: "filtered", reason: blocked });
    else if (!risk.allowed) state.events.push({ t: bar.t, kind: "blocked", reason: risk.reason ?? "blocked" });
    else state.pendingEntry = { reasons: entry.reasons };
  }
  state.prevEntryOn = entryOn;
  state.equity.push({ t: bar.t, equity });
  return state;
}

/** Closes all open positions at the last close (end of a backtest or a paper session). */
export function closeAll(state: SimState, bar: Candle, p: SimParams, reason: string) {
  for (const pos of [...state.positions]) closePosition(state, pos, bar.c, bar.t, reason, p);
  if (state.equity.length) state.equity[state.equity.length - 1] = { t: bar.t, equity: state.cash };
}

export { buildSeries };
