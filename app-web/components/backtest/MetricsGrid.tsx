import { StatTile } from "@/components/ui/StatTile";
import type { Metrics } from "@/lib/engine/metrics";
import { formatPct, formatUsd } from "@/lib/utils/format";

const tone = (n: number) => (n > 0 ? "up" : n < 0 ? "down" : "neutral");

export function MetricsGrid({ m }: { m: Metrics }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <StatTile label="Total return" value={formatPct(m.totalReturnPct)} tone={tone(m.totalReturnPct)} sub={`${formatUsd(m.finalBalance)} final · buy & hold ${formatPct(m.buyHoldReturnPct)}`} />
      <StatTile label="Win rate" value={`${m.winRatePct.toFixed(1)}%`} sub={`${m.trades} trade${m.trades === 1 ? "" : "s"}`} />
      <StatTile label="Max drawdown" value={`−${m.maxDrawdownPct.toFixed(2)}%`} tone={m.maxDrawdownPct > 0 ? "down" : "neutral"} sub="peak to trough" />
      <StatTile
        label="Profit factor"
        value={m.profitFactor === null ? (m.trades > 0 ? "∞" : "—") : m.profitFactor.toFixed(2)}
        sub={m.profitFactor === null && m.trades > 0 ? "no losing trades" : "gross profit / gross loss"}
      />
      <StatTile label="Trades" value={m.trades} sub={`fees ${formatUsd(m.feesPaid)}`} />
      <StatTile label="Avg win" value={m.avgWinPct ? formatPct(m.avgWinPct) : "—"} tone={m.avgWinPct > 0 ? "up" : "neutral"} />
      <StatTile label="Avg loss" value={m.avgLossPct ? formatPct(m.avgLossPct) : "—"} tone={m.avgLossPct < 0 ? "down" : "neutral"} />
      <StatTile label="Sharpe-like" value={m.sharpe.toFixed(2)} sub="annualised, bar returns" />
    </div>
  );
}
