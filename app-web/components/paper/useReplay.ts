"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";
import type { PaperSession } from "@/lib/db/paper";
import type { StrategyVersion } from "@/lib/db/strategies";
import { PAPER_PARAMS } from "@/lib/engine/paper";
import { buildSeries, initialState, markEquity, stepBar, type Position, type SimState, type Trade } from "@/lib/engine/simulator";
import { warmupBars, type Series } from "@/lib/engine/strategyRunner";
import type { Candle } from "@/lib/market/types";
import { TF_MS } from "@/lib/market/types";
import { formatPrice, formatSignedUsd } from "@/lib/utils/format";

export type Speed = "1x" | "4x" | "max";
const DELAY: Record<Speed, number> = { "1x": 110, "4x": 28, max: 0 };
export const REPLAY_DAYS = 7;

export interface FeedItem {
  id: number;
  t: number;
  kind: "buy" | "sell" | "blocked";
  title: string;
  detail: string;
  win?: boolean;
}

export interface ReplayView {
  cash: number;
  equity: number;
  positions: Position[];
  trades: Trade[];
  curve: { t: number; v: number }[];
  shownCandles: Candle[];
  feed: FeedItem[];
  bar: number; // bars processed since start
  totalBars: number;
}

type Phase = "idle" | "loading" | "playing" | "paused" | "saving" | "done" | "error";

const emptyView = (balance: number): ReplayView => ({
  cash: balance,
  equity: balance,
  positions: [],
  trades: [],
  curve: [],
  shownCandles: [],
  feed: [],
  bar: 0,
  totalBars: 0,
});

/**
 * Fast replay: the browser runs the same deterministic engine bar by bar over the last 7 days
 * of real candles for the animation; the server then recomputes the run and saves it.
 */
export function useReplay(agent: Agent, version: StrategyVersion, startBalance: number) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [speed, setSpeed] = useState<Speed>("1x");
  const [view, setView] = useState<ReplayView>(emptyView(startBalance));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<PaperSession | null>(null);
  const sim = useRef<{ state: SimState; candles: Candle[]; series: Series; i: number; start: number; feedId: number; token: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);

  const save = useCallback(
    async (token: string) => {
      setPhase("saving");
      try {
        const { session } = await apiFetch<{ session: PaperSession }>(`/api/agents/${agent.id}/paper`, {
          body: { action: "replay", token, version: version.version, startBalance },
        });
        setSaved(session);
        setPhase("done");
      } catch (e) {
        setError(`Replay finished, but saving failed: ${(e as Error).message}`);
        setPhase("done");
      }
    },
    [agent.id, version.version, startBalance],
  );

  /** Advances one bar and derives the view + decision feed from what changed. */
  const step = useCallback(() => {
    const s = sim.current;
    if (!s) return false;
    if (s.i >= s.candles.length) return false;
    const before = { trades: s.state.trades.length, positions: s.state.positions.map((p) => p.id), events: s.state.events.length };
    stepBar(s.state, s.candles, s.i, version.strategy, { initialBalance: startBalance, ...PAPER_PARAMS }, s.series, agent.limits);
    const bar = s.candles[s.i];
    const items: FeedItem[] = [];
    for (const p of s.state.positions.filter((p) => !before.positions.includes(p.id))) {
      items.push({ id: ++s.feedId, t: p.entryTime, kind: "buy", title: `BUY ${p.qty.toPrecision(4)} ${s.token} @ ${formatPrice(p.entryPrice)}`, detail: p.reasonIn });
    }
    for (const t of s.state.trades.slice(before.trades)) {
      items.push({
        id: ++s.feedId,
        t: t.exitTime,
        kind: "sell",
        win: t.pnl > 0,
        title: `SELL @ ${formatPrice(t.exitPrice)} · ${formatSignedUsd(t.pnl)}`,
        detail: t.reasonOut,
      });
    }
    for (const e of s.state.events.slice(before.events).filter((e) => e.kind === "blocked")) {
      items.push({ id: ++s.feedId, t: e.t, kind: "blocked", title: "Entry blocked by risk rules", detail: e.reason });
    }
    s.i++;
    const equity = markEquity(s.state, bar.c);
    setView((v) => ({
      cash: s.state.cash,
      equity,
      positions: [...s.state.positions],
      trades: [...s.state.trades],
      curve: [...v.curve, { t: bar.t, v: equity }],
      shownCandles: s.candles.slice(Math.max(0, s.start - 1), s.i),
      feed: items.length ? [...items.reverse(), ...v.feed].slice(0, 60) : v.feed,
      bar: s.i - s.start,
      totalBars: s.candles.length - s.start,
    }));
    return true;
  }, [agent.limits, startBalance, version.strategy]);

  const loop = useCallback(() => {
    const d = DELAY[speedRef.current];
    // At max speed, process a few bars per frame.
    const n = d === 0 ? 6 : 1;
    let more = true;
    for (let k = 0; k < n && more; k++) more = step();
    if (!more) {
      stopTimer();
      if (sim.current) void save(sim.current.token);
      return;
    }
    timer.current = setTimeout(loop, d || 16);
  }, [save, step]);

  const start = async (token: string) => {
    stopTimer();
    setError(null);
    setSaved(null);
    setPhase("loading");
    setView(emptyView(startBalance));
    try {
      const tf = version.strategy.timeframe;
      const warmDays = Math.ceil(((warmupBars(version.strategy) + 2) * TF_MS[tf]) / 86_400_000);
      const { candles } = await apiFetch<{ candles: Candle[] }>(
        `/api/market/candles?symbol=${token}&tf=${tf}&days=${Math.min(365, REPLAY_DAYS + warmDays + 1)}`,
      );
      const from = Date.now() - REPLAY_DAYS * 86_400_000;
      const startIndex = candles.findIndex((c) => c.t >= from);
      if (startIndex < 0) throw new Error("No candles for the last 7 days");
      sim.current = {
        state: initialState({ initialBalance: startBalance, ...PAPER_PARAMS }),
        candles,
        series: buildSeries(candles),
        i: startIndex,
        start: startIndex,
        feedId: 0,
        token,
      };
      setPhase("playing");
      timer.current = setTimeout(loop, 50);
    } catch (e) {
      setError((e as Error).message);
      setPhase("error");
    }
  };

  const pause = () => {
    stopTimer();
    setPhase("paused");
  };
  const resume = () => {
    setPhase("playing");
    timer.current = setTimeout(loop, 10);
  };
  const reset = () => {
    stopTimer();
    sim.current = null;
    setView(emptyView(startBalance));
    setSaved(null);
    setError(null);
    setPhase("idle");
  };

  return { phase, speed, setSpeed, view, error, saved, start, pause, resume, reset };
}
