"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, FlaskConical, GitCompare, GraduationCap } from "lucide-react";
import { EquityChart, type EquityLine } from "@/components/charts/EquityChart";
import { PriceChart, type TradeMarker } from "@/components/charts/PriceChart";
import { VirtualFundsBadge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { apiFetch } from "@/lib/api/client";
import type { BacktestRun } from "@/lib/db/backtests";
import type { Candle } from "@/lib/market/types";
import { formatPct } from "@/lib/utils/format";
import { BacktestForm } from "./BacktestForm";
import { MetricsGrid } from "./MetricsGrid";
import { TradeLog } from "./TradeLog";
import { useBacktests } from "./useBacktests";

export const DISCLAIMER = "Simulated and historical results do not guarantee future performance.";

function usePriceCandles(run: BacktestRun | null) {
  const [candles, setCandles] = useState<Candle[] | null>(null);
  useEffect(() => {
    if (!run) return;
    setCandles(null);
    const { token, timeframe, days } = run.params;
    apiFetch<{ candles: Candle[] }>(`/api/market/candles?symbol=${token}&tf=${timeframe}&days=${days}`)
      .then((r) => setCandles(r.candles.filter((c) => c.t >= run.params.from && c.t <= run.params.to)))
      .catch(() => setCandles([]));
  }, [run]);
  return candles;
}

function RangeLabel({ run }: { run: BacktestRun }) {
  const d = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return (
    <span>
      {run.params.token} · {run.params.timeframe} · {d(run.params.from)} – {d(run.params.to)} · v{run.strategyVersion} · {run.params.bars} bars ·
      source {run.params.source}
    </span>
  );
}

export function BacktestView({ agentId, initialToken }: { agentId: string; initialToken?: string }) {
  const bt = useBacktests(agentId);
  const { agent, versions, current, compare } = bt;
  const candles = usePriceCandles(current);
  const [compareVersion, setCompareVersion] = useState<number | "">("");

  const lines: EquityLine[] = useMemo(() => {
    if (!current) return [];
    const l: EquityLine[] = [
      { name: `Strategy v${current.strategyVersion}`, color: "#14F1B5", points: current.curve.map((p) => ({ t: p.t, v: p.equity })) },
      { name: `Buy & hold ${current.params.token}`, color: "#8A8A94", dashed: true, points: current.curve.map((p) => ({ t: p.t, v: p.buyHold })) },
    ];
    if (compare) l.push({ name: `Strategy v${compare.strategyVersion}`, color: "#9945FF", points: compare.curve.map((p) => ({ t: p.t, v: p.equity })) });
    return l;
  }, [current, compare]);

  const markers: TradeMarker[] = useMemo(
    () =>
      (current?.trades ?? []).flatMap((t) => [
        { t: t.entryTime, side: "buy" as const },
        { t: t.exitTime, side: "sell" as const, win: t.pnl > 0, text: formatPct(t.pnlPct, 1) },
      ]),
    [current],
  );

  if (bt.loadError) {
    return (
      <Card>
        {bt.loadError.status === 404 ? (
          <EmptyState icon={Bot} title="Agent not found" action={<Link href="/agents" className={buttonClass("secondary")}>Back to agents</Link>} />
        ) : (
          <ErrorState message={bt.loadError.message} onRetry={bt.reload} />
        )}
      </Card>
    );
  }
  if (!agent || !versions) return <Skeleton className="h-96 rounded-2xl" />;

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Link href={`/agents/${agent.id}`} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-text" aria-label="Back to agent">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Backtest</h1>
          <p className="text-sm text-muted">{agent.name} on real historical prices</p>
        </div>
      </div>
      <VirtualFundsBadge />
    </div>
  );

  if (versions.length === 0) {
    return (
      <div className="space-y-4">
        {header}
        <Card>
          <EmptyState
            icon={GraduationCap}
            title="No approved strategy yet"
            description="Teach your agent in the Training Studio and approve a version. Backtests run on approved, fingerprinted versions."
            action={<Link href={`/agents/${agent.id}/studio`} className={buttonClass("primary")}>Open Training Studio</Link>}
          />
        </Card>
      </div>
    );
  }

  const otherVersions = versions.filter((v) => v.version !== current?.strategyVersion);

  return (
    <div className="space-y-4">
      {header}
      <Card>
        <BacktestForm tokens={agent.allowedTokens} versions={versions} initialToken={initialToken} running={bt.running === "main"} onRun={(r) => void bt.run(r)} />
        {bt.runError && <p className="mt-3 text-sm text-down">{bt.runError}</p>}
      </Card>

      {bt.running === "main" && !current && <Skeleton className="h-72 rounded-2xl" />}

      {current ? (
        <>
          <p className="text-xs text-muted">
            <RangeLabel run={current} />
          </p>
          <MetricsGrid m={current.metrics} />

          <Card>
            <CardHeader
              title="Equity curve"
              action={
                otherVersions.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      value={compareVersion}
                      onChange={(e) => setCompareVersion(e.target.value ? Number(e.target.value) : "")}
                      className="h-9 rounded-lg border border-border bg-surface-2 px-2 text-xs"
                      aria-label="Compare with version"
                    >
                      <option value="">Compare with version…</option>
                      {otherVersions.map((v) => (
                        <option key={v.version} value={v.version}>
                          v{v.version}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={compareVersion === ""}
                      loading={bt.running === "compare"}
                      onClick={() =>
                        void bt.run(
                          {
                            token: current.params.token,
                            timeframe: current.params.timeframe,
                            days: current.params.days as 30 | 90 | 365,
                            initialBalance: current.params.initialBalance,
                            feePct: current.params.feePct,
                            slippagePct: current.params.slippagePct,
                            version: Number(compareVersion),
                          },
                          "compare",
                        )
                      }
                    >
                      <GitCompare className="h-3.5 w-3.5" /> Overlay
                    </Button>
                  </div>
                )
              }
            />
            <EquityChart lines={lines} />
            {compare && (
              <p className="mt-2 text-xs text-muted">
                v{compare.strategyVersion}: {formatPct(compare.metrics.totalReturnPct)} return, {compare.metrics.trades} trades, max drawdown −
                {compare.metrics.maxDrawdownPct.toFixed(2)}%
              </p>
            )}
          </Card>

          <Card>
            <CardHeader title={`${current.params.token} price with trades`} />
            {candles === null ? <Skeleton className="h-80" /> : <PriceChart candles={candles} markers={markers} />}
          </Card>

          <Card>
            <CardHeader title="Trade log" action={<span className="text-xs text-muted">why each trade happened</span>} />
            <TradeLog trades={current.trades} />
          </Card>
        </>
      ) : (
        bt.running !== "main" && (
          <Card>
            <EmptyState icon={FlaskConical} title="Run your first backtest" description="Pick a token and date range above. Results use real historical candles and virtual funds." />
          </Card>
        )
      )}

      {bt.runs.length > 0 && (
        <Card>
          <CardHeader title="Saved runs" />
          <ul className="divide-y divide-border">
            {bt.runs.slice(0, 10).map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => void bt.open(r.id)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-text">
                  <span className="text-sm">
                    v{r.strategyVersion} · {r.params.token} · {r.params.days === 365 ? "1y" : `${r.params.days}d`} · {r.metrics.trades} trades
                  </span>
                  <span className={`tabular text-sm font-semibold ${r.metrics.totalReturnPct >= 0 ? "text-up" : "text-down"}`}>
                    {formatPct(r.metrics.totalReturnPct)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-center text-xs text-muted">{DISCLAIMER}</p>
    </div>
  );
}
