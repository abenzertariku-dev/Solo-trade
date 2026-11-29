"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Award, Bot, FlaskConical, GraduationCap, PlayCircle } from "lucide-react";
import { useSession } from "@/components/auth/SessionProvider";
import { buttonClass } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { StatTile } from "@/components/ui/StatTile";
import { apiFetch } from "@/lib/api/client";
import { bpsToPct, RISK_PRESETS } from "@/lib/agents/limits";
import type { Agent } from "@/lib/agents/types";
import { ActivityList } from "./ActivityList";
import { AgentAvatar } from "./AgentAvatar";
import { AgentControls } from "./AgentControls";
import { useAgents } from "./AgentsProvider";
import { OnChainPanel } from "./OnChainPanel";
import { StatusBadge } from "./StatusBadge";
import { LatestBacktest } from "./LatestBacktest";
import { useAgentDetail } from "./useAgentDetail";

export function AgentDetailView({ id }: { id: string }) {
  const { session } = useSession();
  const { upsert } = useAgents();
  const { data, error, reload, setData } = useAgentDetail(id);
  const [chainRefresh, setChainRefresh] = useState(0);
  const synced = useRef(false);

  // Chain is the source of truth: re-sync the app record once per visit.
  useEffect(() => {
    if (!data || synced.current) return;
    synced.current = true;
    apiFetch<{ agent: Agent }>(`/api/agents/${id}`, { method: "PATCH", body: { action: "sync" } })
      .then(({ agent }) => {
        upsert(agent);
        setData((d) => (d ? { ...d, agent } : d));
      })
      .catch(() => undefined);
  }, [data, id, setData, upsert]);

  if (error) {
    return error.status === 404 ? (
      <Card>
        <EmptyState
          icon={Bot}
          title="Agent not found"
          description="It doesn't exist or belongs to another wallet."
          action={<Link href="/agents" className={buttonClass("secondary")}>Back to agents</Link>}
        />
      </Card>
    ) : (
      <Card>
        <ErrorState message={error.message} onRetry={reload} />
      </Card>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-72" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  const { agent, events, latestStrategyHash } = data;
  const onChanged = () => {
    void reload();
    setChainRefresh((n) => n + 1);
  };

  return (
    <div className="space-y-5">
      <Link href="/agents" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text">
        <ArrowLeft className="h-4 w-4" /> Agents
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <AgentAvatar avatar={agent.avatar} size={64} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold sm:text-3xl">{agent.name}</h1>
              <StatusBadge status={agent.status} />
            </div>
            <p className="mt-1 text-sm text-muted">
              {RISK_PRESETS[agent.riskLevel].label} risk · {agent.allowedTokens.join(", ")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/agents/${agent.id}/studio`} className={buttonClass("primary", "sm")}>
            <GraduationCap className="h-4 w-4" /> Training Studio
          </Link>
          {data.latestStrategyVersion && (
            <Link href={`/agents/${agent.id}/backtest`} className={buttonClass("secondary", "sm")}>
              <FlaskConical className="h-4 w-4" /> Backtest
            </Link>
          )}
          {data.latestStrategyVersion && (
            <Link href={`/agents/${agent.id}/paper`} className={buttonClass("secondary", "sm")}>
              <PlayCircle className="h-4 w-4" /> Paper Trade
            </Link>
          )}
          <Link href={`/agents/${agent.id}/evaluation`} className={buttonClass("secondary", "sm")}>
            <Award className="h-4 w-4" /> Evaluation
          </Link>
          <AgentControls agent={agent} onChanged={onChanged} />
        </div>
      </div>

      {agent.status === "stopped" && (
        <p className="rounded-2xl border border-down/30 bg-down/5 p-4 text-sm text-down">
          This agent is stopped on-chain. It can&apos;t resume, change limits or be evaluated until you approve a
          new strategy version.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Max trade size" value={`${bpsToPct(agent.limits.maxTradeBps)}%`} sub="of portfolio" />
        <StatTile label="Max daily loss" value={`${bpsToPct(agent.limits.maxDailyLossBps)}%`} sub="then trading locks" />
        <StatTile label="Open positions" value={agent.limits.maxOpenPositions} sub="maximum at once" />
        <StatTile
          label="Strategy version"
          value={data.latestStrategyVersion ? `v${data.latestStrategyVersion}` : "None yet"}
          sub={data.latestStrategyVersion ? "fingerprinted on-chain" : "teach it in the Studio"}
        />
      </div>

      <LatestBacktest agentId={agent.id} hasStrategy={Boolean(data.latestStrategyVersion)} />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <OnChainPanel
            agent={agent}
            ownerWallet={session?.wallet ?? ""}
            latestStrategyHash={latestStrategyHash}
            lastSlot={events.find((e) => e.slot !== null)?.slot ?? null}
            refreshKey={chainRefresh}
          />
        </div>
        <Card className="lg:col-span-2">
          <CardHeader title="On-chain activity" />
          <ActivityList events={events} />
        </Card>
      </div>
    </div>
  );
}
