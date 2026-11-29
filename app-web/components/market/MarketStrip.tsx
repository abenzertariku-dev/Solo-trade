"use client";

import Link from "next/link";
import { Sparkline } from "@/components/charts/Sparkline";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { formatPrice } from "@/lib/utils/format";
import { ChangePct, TokenIcon } from "./TokenIcon";
import { useQuotes } from "./useQuotes";

export function MarketStrip() {
  const { quotes, source, error, reload } = useQuotes();
  return (
    <Card>
      <CardHeader
        title="Markets"
        action={
          <div className="flex items-center gap-3">
            {source && (
              <Badge tone="up" dot>
                Live · {source}
              </Badge>
            )}
            <Link href="/markets" className="text-sm text-[#b98aff] hover:underline">
              All markets
            </Link>
          </div>
        }
      />
      {error && !quotes ? (
        <ErrorState message={error} onRetry={reload} className="py-4" />
      ) : !quotes ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 md:grid md:grid-cols-3 md:overflow-visible xl:grid-cols-6">
          {quotes.map((q) => (
            <Link
              key={q.symbol}
              href={`/markets?token=${q.symbol}`}
              className="min-w-[150px] rounded-xl border border-border bg-surface-2/50 p-3 transition-colors hover:border-brand-2/40"
            >
              <div className="flex items-center gap-2">
                <TokenIcon symbol={q.symbol} image={q.image} size={22} />
                <span className="text-sm font-semibold">{q.symbol}</span>
              </div>
              <p className="tabular mt-2 font-display text-base font-semibold">{formatPrice(q.price)}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <ChangePct value={q.change24hPct} className="text-xs" />
                <Sparkline values={q.sparkline7d} width={56} height={20} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
