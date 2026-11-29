"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Sparkline } from "@/components/charts/Sparkline";
import { PageHeader } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { formatCompactUsd, formatPrice } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { ChangePct, TokenIcon } from "./TokenIcon";
import { TokenDetail } from "./TokenDetail";
import { useQuotes } from "./useQuotes";

export function MarketsView() {
  const router = useRouter();
  const params = useSearchParams();
  const selected = params.get("token");
  const { quotes, source, updatedAt, error, reload } = useQuotes();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (quotes ?? []).filter((t) => !q || t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
  }, [quotes, query]);
  const selectedQuote = quotes?.find((q) => q.symbol === selected);
  const select = (symbol: string | null) => router.replace(symbol ? `/markets?token=${symbol}` : "/markets", { scroll: false });

  return (
    <>
      <PageHeader
        title="Markets"
        subtitle="Solana ecosystem tokens your agents can trade."
        actions={
          source && (
            <Badge tone="up" dot>
              Live · {source}
              {updatedAt ? ` · ${new Date(updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
            </Badge>
          )
        }
      />

      <div className="space-y-4">
        {selectedQuote && <TokenDetail quote={selectedQuote} onClose={() => select(null)} />}

        <Card className="p-0 sm:p-0">
          <div className="border-b border-border p-3">
            <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
              <Search className="h-4 w-4 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tokens"
                className="h-full flex-1 bg-transparent text-sm placeholder:text-muted/70 focus:outline-none"
              />
            </label>
          </div>

          {error && !quotes ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !quotes ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={Search} title="No matching tokens" className="py-8" />
          ) : (
            <table className="w-full text-sm">
              <thead className="hidden text-left text-[11px] uppercase tracking-wide text-muted md:table-header-group">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Token</th>
                  <th className="px-4 py-2.5 text-right font-medium">Price</th>
                  <th className="px-4 py-2.5 text-right font-medium">24h</th>
                  <th className="px-4 py-2.5 text-right font-medium">Volume</th>
                  <th className="px-4 py-2.5 text-right font-medium">Market cap</th>
                  <th className="px-4 py-2.5 text-right font-medium">7 days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((q) => (
                  <tr
                    key={q.symbol}
                    onClick={() => select(q.symbol)}
                    className={cn("cursor-pointer transition-colors hover:bg-surface-2/60", q.symbol === selected && "bg-surface-2/60")}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <TokenIcon symbol={q.symbol} image={q.image} />
                        <div>
                          <p className="font-semibold">{q.symbol}</p>
                          <p className="text-xs text-muted">{q.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="tabular px-4 py-3 text-right font-medium">
                      {formatPrice(q.price)}
                      <ChangePct value={q.change24hPct} className="block text-xs md:hidden" />
                    </td>
                    <td className="hidden px-4 py-3 text-right md:table-cell">
                      <ChangePct value={q.change24hPct} />
                    </td>
                    <td className="tabular hidden px-4 py-3 text-right text-muted md:table-cell">{formatCompactUsd(q.volume24hUsd)}</td>
                    <td className="tabular hidden px-4 py-3 text-right text-muted md:table-cell">{formatCompactUsd(q.marketCapUsd)}</td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <Sparkline values={q.sparkline7d} className="ml-auto" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
