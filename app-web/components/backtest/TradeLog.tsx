import { ListOrdered } from "lucide-react";
import { EmptyState } from "@/components/ui/States";
import type { Trade } from "@/lib/engine/simulator";
import { formatPrice, formatSignedUsd } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const when = (t: number) =>
  new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

export function TradeLog({ trades, limit = 200 }: { trades: Trade[]; limit?: number }) {
  if (trades.length === 0) {
    return <EmptyState icon={ListOrdered} title="No trades" description="The entry rules never triggered in this period." className="py-6" />;
  }
  const rows = [...trades].reverse().slice(0, limit);
  return (
    <div className="space-y-2">
      {rows.map((t) => {
        const win = t.pnl > 0;
        return (
          <div key={`${t.id}-${t.entryTime}`} className="rounded-xl border border-border bg-surface-2/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="tabular text-sm">
                <span className="font-semibold text-up">BUY</span> {when(t.entryTime)} @ {formatPrice(t.entryPrice)}
                <span className="mx-1.5 text-muted">→</span>
                <span className={cn("font-semibold", win ? "text-up" : "text-down")}>SELL</span> {when(t.exitTime)} @ {formatPrice(t.exitPrice)}
              </p>
              <p className={cn("tabular text-sm font-semibold", win ? "text-up" : "text-down")}>
                {win ? "▲" : "▼"} {formatSignedUsd(t.pnl)} ({t.pnlPct >= 0 ? "+" : "−"}
                {Math.abs(t.pnlPct).toFixed(2)}%)
              </p>
            </div>
            <div className="mt-1.5 grid gap-1 text-xs text-muted sm:grid-cols-2">
              <p>
                <span className="text-text/80">In:</span> {t.reasonIn}
              </p>
              <p>
                <span className="text-text/80">Out:</span> {t.reasonOut}
              </p>
            </div>
          </div>
        );
      })}
      {trades.length > limit && <p className="text-center text-xs text-muted">Showing the latest {limit} of {trades.length} trades.</p>}
    </div>
  );
}
