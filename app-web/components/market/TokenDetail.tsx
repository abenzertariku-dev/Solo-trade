"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, Plus, X } from "lucide-react";
import { useAgents } from "@/components/agents/AgentsProvider";
import { PriceChart } from "@/components/charts/PriceChart";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { apiFetch } from "@/lib/api/client";
import type { Candle, TokenQuote } from "@/lib/market/types";
import { formatCompactUsd, formatPrice } from "@/lib/utils/format";
import { ChangePct, TokenIcon } from "./TokenIcon";

const RANGE_DAYS = { "1h": 7, "4h": 30, "1d": 180 } as const;

export function TokenDetail({ quote, onClose }: { quote: TokenQuote; onClose: () => void }) {
  const { agents } = useAgents();
  const [tf, setTf] = useState<"1h" | "4h" | "1d">("1h");
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    setCandles(null);
    setError(null);
    apiFetch<{ candles: Candle[]; source: string }>(`/api/market/candles?symbol=${quote.symbol}&tf=${tf}&days=${RANGE_DAYS[tf]}`)
      .then((r) => {
        setCandles(r.candles);
        setSource(r.source);
      })
      .catch((e: Error) => setError(e.message));
  }, [quote.symbol, tf, nonce]);

  const eligible = agents.filter((a) => a.allowedTokens.includes(quote.symbol) && a.status !== "stopped");

  return (
    <Card className="animate-fade-in">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <TokenIcon symbol={quote.symbol} image={quote.image} size={40} />
          <div>
            <p className="font-display text-lg font-semibold">
              {quote.name} <span className="text-muted">{quote.symbol}</span>
            </p>
            <p className="tabular text-sm">
              {formatPrice(quote.price)} <ChangePct value={quote.change24hPct} className="ml-1 text-xs" />
              <span className="ml-2 text-xs text-muted">Vol {formatCompactUsd(quote.volume24hUsd)}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Tabs
            value={tf}
            onChange={setTf}
            items={[
              { value: "1h", label: "1h" },
              { value: "4h", label: "4h" },
              { value: "1d", label: "1d" },
            ]}
          />
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-text" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
      ) : candles === null ? (
        <Skeleton className="h-80" />
      ) : (
        <>
          <PriceChart candles={candles} />
          <p className="mt-2 text-right text-[11px] text-muted">Candles: {source}</p>
        </>
      )}

      <div className="mt-4 border-t border-border pt-4">
        <p className="label mb-2">Backtest a strategy on this token</p>
        {eligible.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            No active agent is allowed to trade {quote.symbol}.
            <Link href="/agents/new" className={buttonClass("secondary", "sm")}>
              <Plus className="h-4 w-4" /> Create agent
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {eligible.map((a) => (
              <Link key={a.id} href={`/agents/${a.id}/backtest?token=${quote.symbol}`} className={buttonClass("secondary", "sm")}>
                <FlaskConical className="h-4 w-4" /> {a.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
