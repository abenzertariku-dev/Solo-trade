"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Ban, CheckCircle2, Pause, Play, RotateCcw, TrendingDown, TrendingUp } from "lucide-react";
import { EquityChart } from "@/components/charts/EquityChart";
import type { TradeMarker } from "@/components/charts/PriceChart";
import { TradeLog } from "@/components/backtest/TradeLog";
import { VirtualFundsBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { Tabs } from "@/components/ui/Tabs";
import type { Agent } from "@/lib/agents/types";
import type { StrategyVersion } from "@/lib/db/strategies";
import { formatPct, formatPrice, formatSignedUsd, formatUsd } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { ReplayChart } from "./ReplayChart";
import { REPLAY_DAYS, useReplay, type FeedItem, type Speed } from "./useReplay";

const START_BALANCE = 10_000;

function Feed({ items }: { items: FeedItem[] }) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">Decisions appear here as the agent trades.</p>;
  return (
    <ul className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
      <AnimatePresence initial={false}>
        {items.map((f) => (
          <motion.li
            key={f.id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "rounded-xl border border-l-[3px] border-border bg-surface-2/50 px-3 py-2",
              f.kind === "buy" ? "border-l-brand-2" : f.kind === "blocked" ? "border-l-warn" : f.win ? "border-l-up" : "border-l-down",
            )}
          >
            <p className="flex items-center gap-1.5 text-sm font-medium">
              {f.kind === "buy" ? <TrendingUp className="h-3.5 w-3.5 text-brand-2" /> : f.kind === "blocked" ? <Ban className="h-3.5 w-3.5 text-warn" /> : <TrendingDown className={cn("h-3.5 w-3.5", f.win ? "text-up" : "text-down")} />}
              {f.title}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {new Date(f.t).toLocaleString("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })} · {f.detail}
            </p>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

export function FastReplay({ agent, version }: { agent: Agent; version: StrategyVersion }) {
  const [token, setToken] = useState(agent.allowedTokens[0]);
  const r = useReplay(agent, version, START_BALANCE);
  const { view } = r;
  const pnl = view.equity - START_BALANCE;
  const running = r.phase === "playing" || r.phase === "paused" || r.phase === "saving" || r.phase === "done";
  const lastPrice = view.shownCandles.at(-1)?.c;

  const markers: TradeMarker[] = useMemo(
    () => [
      ...view.trades.flatMap((t) => [
        { t: t.entryTime, side: "buy" as const },
        { t: t.exitTime, side: "sell" as const, win: t.pnl > 0, text: formatPct(t.pnlPct, 1) },
      ]),
      ...view.positions.map((p) => ({ t: p.entryTime, side: "buy" as const })),
    ],
    [view.trades, view.positions],
  );
  const curveLines = useMemo(() => [{ name: "Virtual equity", color: "#14F1B5", points: view.curve }], [view.curve]);
  const progress = view.totalBars ? Math.round((view.bar / view.totalBars) * 100) : 0;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="label mb-1.5 block">Token</span>
              <select
                value={token}
                disabled={r.phase === "playing" || r.phase === "loading"}
                onChange={(e) => setToken(e.target.value)}
                className="h-10 rounded-xl border border-border bg-surface-2 px-3 text-sm"
              >
                {agent.allowedTokens.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <div>
              <span className="label mb-1.5 block">Speed</span>
              <Tabs<Speed>
                value={r.speed}
                onChange={r.setSpeed}
                items={[
                  { value: "1x", label: "1×" },
                  { value: "4x", label: "4×" },
                  { value: "max", label: "Max" },
                ]}
              />
            </div>
          </div>
          <div className="flex gap-2">
            {r.phase === "playing" ? (
              <Button variant="secondary" onClick={r.pause}>
                <Pause className="h-4 w-4" /> Pause
              </Button>
            ) : r.phase === "paused" ? (
              <Button onClick={r.resume}>
                <Play className="h-4 w-4" /> Resume
              </Button>
            ) : (
              <Button onClick={() => void r.start(token)} loading={r.phase === "loading"} disabled={r.phase === "saving"}>
                <Play className="h-4 w-4" /> {r.phase === "done" ? "Replay again" : `Replay last ${REPLAY_DAYS} days`}
              </Button>
            )}
            {running && (
              <Button variant="ghost" onClick={r.reset} disabled={r.phase === "saving"}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          Replays the last {REPLAY_DAYS} days of real {version.strategy.timeframe} candles, bar by bar, with strategy v{version.version}, $10,000 of
          virtual funds, 0.1% fees and 0.05% slippage. Same engine as backtests.
        </p>
        {r.error && <p className="mt-2 text-sm text-down">{r.error}</p>}
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Virtual balance" value={formatUsd(view.equity)} sub={<VirtualFundsBadge className="mt-1" />} />
        <StatTile label="P&L" value={formatSignedUsd(pnl)} tone={pnl > 0 ? "up" : pnl < 0 ? "down" : "neutral"} sub={formatPct((pnl / START_BALANCE) * 100)} />
        <StatTile label="Trades" value={view.trades.length} sub={`${view.positions.length} open`} />
        <StatTile label={`${token} price`} value={lastPrice ? formatPrice(lastPrice) : "—"} sub={running ? `${progress}% of ${REPLAY_DAYS} days` : "replay not started"} />
      </div>

      {running && (
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div className="bg-brand h-full transition-[width] duration-150" style={{ width: `${progress}%` }} />
        </div>
      )}

      {r.phase === "loading" && <Skeleton className="h-80 rounded-2xl" />}

      {running && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title={`${token} · ${version.strategy.timeframe}`} />
            <ReplayChart candles={view.shownCandles} markers={markers} />
          </Card>
          <Card>
            <CardHeader title="Agent decisions" />
            <Feed items={view.feed} />
          </Card>
        </div>
      )}

      {running && view.positions.length > 0 && lastPrice && (
        <Card>
          <CardHeader title="Open positions" />
          <ul className="divide-y divide-border">
            {view.positions.map((p) => {
              const u = p.qty * lastPrice - p.cost;
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span className="tabular">
                    {p.qty.toPrecision(4)} {token} @ {formatPrice(p.entryPrice)}
                  </span>
                  <span className={cn("tabular font-semibold", u >= 0 ? "text-up" : "text-down")}>{formatSignedUsd(u)} unrealized</span>
                  <span className="w-full text-xs text-muted">{p.reasonIn}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {(r.phase === "saving" || r.phase === "done") && (
        <>
          <Card>
            <CardHeader
              title="Session equity"
              action={
                r.saved ? (
                  <span className="flex items-center gap-1.5 text-xs text-up">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Saved · verified by the server ({formatUsd(r.saved.balance)})
                  </span>
                ) : (
                  <span className="text-xs text-muted">Saving…</span>
                )
              }
            />
            <EquityChart height={200} lines={curveLines} />
          </Card>
          <Card>
            <CardHeader title="Trade log" action={<span className="text-xs text-muted">why each trade happened</span>} />
            <TradeLog trades={view.trades} />
          </Card>
        </>
      )}
    </div>
  );
}
