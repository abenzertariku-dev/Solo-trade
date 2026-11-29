"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { EquityChart } from "@/components/charts/EquityChart";
import { VirtualFundsBadge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/States";
import { StatTile } from "@/components/ui/StatTile";
import { apiFetch } from "@/lib/api/client";
import type { BacktestRun, BacktestSummary } from "@/lib/db/backtests";
import { formatPct, formatUsd } from "@/lib/utils/format";

/** Agent page: stats and equity curve from the most recent backtest. */
export function LatestBacktest({ agentId, hasStrategy }: { agentId: string; hasStrategy: boolean }) {
  const [run, setRun] = useState<BacktestRun | null | undefined>(undefined);

  useEffect(() => {
    apiFetch<{ runs: BacktestSummary[] }>(`/api/agents/${agentId}/backtest`)
      .then(async ({ runs }) => {
        if (!runs[0]) return setRun(null);
        setRun((await apiFetch<{ run: BacktestRun }>(`/api/agents/${agentId}/backtest?id=${runs[0].id}`)).run);
      })
      .catch(() => setRun(null));
  }, [agentId]);

  if (run === undefined) return <Skeleton className="h-64 rounded-2xl" />;

  if (run === null) {
    return (
      <Card>
        <EmptyState
          icon={FlaskConical}
          title="No backtests yet"
          description={hasStrategy ? "Test the approved strategy on real historical prices." : "Approve a strategy in the Training Studio, then backtest it."}
          className="py-6"
          action={
            hasStrategy ? (
              <Link href={`/agents/${agentId}/backtest`} className={buttonClass("secondary", "sm")}>
                Run a backtest
              </Link>
            ) : undefined
          }
        />
      </Card>
    );
  }

  const m = run.metrics;
  return (
    <Card>
      <CardHeader
        title={`Latest backtest · v${run.strategyVersion} · ${run.params.token} ${run.params.days === 365 ? "1y" : `${run.params.days}d`}`}
        action={<VirtualFundsBadge />}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Virtual balance" value={formatUsd(m.finalBalance)} sub={`from ${formatUsd(run.params.initialBalance)}`} />
        <StatTile label="Total return" value={formatPct(m.totalReturnPct)} tone={m.totalReturnPct >= 0 ? "up" : "down"} />
        <StatTile label="Win rate" value={`${m.winRatePct.toFixed(1)}%`} sub={`${m.trades} trades`} />
        <StatTile label="Max drawdown" value={`−${m.maxDrawdownPct.toFixed(2)}%`} tone="down" />
      </div>
      <EquityChart
        height={220}
        lines={[
          { name: "Strategy", color: "#14F1B5", points: run.curve.map((p) => ({ t: p.t, v: p.equity })) },
          { name: `Buy & hold ${run.params.token}`, color: "#8A8A94", dashed: true, points: run.curve.map((p) => ({ t: p.t, v: p.buyHold })) },
        ]}
      />
    </Card>
  );
}
