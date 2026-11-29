"use client";

import { useCallback, useEffect, useState } from "react";
import { Radio, Square } from "lucide-react";
import { TradeLog } from "@/components/backtest/TradeLog";
import { VirtualFundsBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { useToast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";
import type { PaperSession } from "@/lib/db/paper";
import type { StrategyVersion } from "@/lib/db/strategies";
import type { PaperSnapshot } from "@/lib/engine/paper";
import { TF_MS } from "@/lib/market/types";
import { formatPrice, formatSignedUsd, formatUsd } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const POLL_MS = 60_000;
const key = (agentId: string) => `solo:liveSession:${agentId}`;

interface TickResponse {
  session: PaperSession;
  snapshot?: PaperSnapshot;
  livePrice?: number | null;
}

/** Live paper session: the server re-evaluates the strategy on each closed candle since the start. */
export function LiveSession({ agent, version }: { agent: Agent; version: StrategyVersion }) {
  const { toast } = useToast();
  const [token, setToken] = useState(agent.allowedTokens[0]);
  const [data, setData] = useState<TickResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const sessionId = data?.session.status === "running" ? data.session.id : null;

  const tick = useCallback(
    async (id: string, action: "tick" | "stop" = "tick") => {
      try {
        const r = await apiFetch<TickResponse>(`/api/agents/${agent.id}/paper`, { body: { action, sessionId: id } });
        setData(r);
        if (r.session.status === "stopped") localStorage.removeItem(key(agent.id));
      } catch (e) {
        toast({ kind: "error", title: "Live session update failed", description: (e as Error).message });
      }
    },
    [agent.id, toast],
  );

  // Resume a running session after a reload.
  useEffect(() => {
    const id = localStorage.getItem(key(agent.id));
    if (id) void tick(id);
  }, [agent.id, tick]);

  useEffect(() => {
    if (!sessionId) return;
    const poll = setInterval(() => void tick(sessionId), POLL_MS);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [sessionId, tick]);

  const start = async () => {
    setBusy(true);
    try {
      const { session } = await apiFetch<{ session: PaperSession }>(`/api/agents/${agent.id}/paper`, {
        body: { action: "start", token, version: version.version, startBalance: 10_000 },
      });
      localStorage.setItem(key(agent.id), session.id);
      await tick(session.id);
    } catch (e) {
      toast({ kind: "error", title: "Couldn't start a live session", description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (!sessionId) return;
    setBusy(true);
    await tick(sessionId, "stop");
    setBusy(false);
  };

  const snap = data?.snapshot;
  const price = data?.livePrice ?? snap?.lastBar?.c ?? null;
  const unrealized = snap && price ? snap.openPositions.reduce((a, p) => a + p.qty * price - p.cost, 0) : 0;
  const equity = snap ? snap.cash + snap.openPositions.reduce((a, p) => a + p.qty * (price ?? p.entryPrice), 0) : 10_000;
  const tfMs = TF_MS[version.strategy.timeframe];
  const nextClose = Math.ceil(now / tfMs) * tfMs;
  const mins = Math.max(0, Math.round((nextClose - now) / 60_000));
  const startsAt = data?.session.meta.startedAt ?? 0;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="block">
            <span className="label mb-1.5 block">Token</span>
            <select value={token} disabled={Boolean(sessionId)} onChange={(e) => setToken(e.target.value)} className="h-10 rounded-xl border border-border bg-surface-2 px-3 text-sm">
              {agent.allowedTokens.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {sessionId ? (
            <Button variant="danger" onClick={stop} loading={busy}>
              <Square className="h-4 w-4" /> Stop session
            </Button>
          ) : (
            <Button onClick={start} loading={busy}>
              <Radio className="h-4 w-4" /> Start live session ($10,000)
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">
          Uses live {version.strategy.timeframe} candles. The agent checks its rules each time a candle closes, and this page refreshes every
          minute while it&apos;s open. Quiet markets can mean hours without a trade. Use Fast replay to see the agent in action now.
        </p>
      </Card>

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatTile label="Virtual balance" value={formatUsd(equity)} sub={<VirtualFundsBadge className="mt-1" />} />
            <StatTile label="Unrealized P&L" value={formatSignedUsd(unrealized)} tone={unrealized > 0 ? "up" : unrealized < 0 ? "down" : "neutral"} />
            <StatTile label={`${data.session.meta.token} live`} value={price ? formatPrice(price) : "—"} sub={data.livePrice ? "CoinGecko" : "last close"} />
            <StatTile
              label={sessionId ? "Next check" : "Status"}
              value={sessionId ? (startsAt > now ? `starts in ${Math.round((startsAt - now) / 60_000)}m` : `in ${mins}m`) : "Stopped"}
              sub={`${snap?.bars ?? 0} candles evaluated`}
            />
          </div>
          {snap && snap.openPositions.length > 0 && (
            <Card>
              <CardHeader title="Open positions" />
              {snap.openPositions.map((p) => (
                <p key={p.id} className="tabular py-1 text-sm">
                  {p.qty.toPrecision(4)} @ {formatPrice(p.entryPrice)} ·{" "}
                  <span className={cn(price && p.qty * price >= p.cost ? "text-up" : "text-down")}>
                    {price ? formatSignedUsd(p.qty * price - p.cost) : ""}
                  </span>{" "}
                  <span className="text-xs text-muted">{p.reasonIn}</span>
                </p>
              ))}
            </Card>
          )}
          <Card>
            <CardHeader title="Session trades" />
            <TradeLog trades={snap?.trades ?? []} />
          </Card>
        </>
      )}
    </div>
  );
}
