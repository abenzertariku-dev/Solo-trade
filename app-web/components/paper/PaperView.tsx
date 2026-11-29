"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { DISCLAIMER } from "@/components/backtest/BacktestView";
import { VirtualFundsBadge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { apiFetch } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";
import type { StrategyVersion } from "@/lib/db/strategies";
import { FastReplay } from "./FastReplay";
import { LiveSession } from "./LiveSession";

export function PaperView({ agentId }: { agentId: string }) {
  const [agent, setAgent] = useState<Agent | null>(null);
  const [versions, setVersions] = useState<StrategyVersion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"replay" | "live">("replay");

  const load = useCallback(async () => {
    setError(null);
    try {
      const [a, v] = await Promise.all([
        apiFetch<{ agent: Agent }>(`/api/agents/${agentId}`),
        apiFetch<{ versions: StrategyVersion[] }>(`/api/agents/${agentId}/strategies`),
      ]);
      setAgent(a.agent);
      setVersions(v.versions);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [agentId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <Card><ErrorState message={error} onRetry={load} /></Card>;
  if (!agent || !versions) return <Skeleton className="h-96 rounded-2xl" />;

  const version = versions[0];
  const blocked = agent.status === "paused" || agent.status === "stopped";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={`/agents/${agent.id}`} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-text" aria-label="Back to agent">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">Paper trading</h1>
            <p className="text-sm text-muted">
              {agent.name}
              {version ? ` · strategy v${version.version}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <VirtualFundsBadge />
          {version && !blocked && (
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: "replay", label: "Fast replay" },
                { value: "live", label: "Live session" },
              ]}
            />
          )}
        </div>
      </div>

      {!version ? (
        <Card>
          <EmptyState
            icon={GraduationCap}
            title="No approved strategy yet"
            description="Approve a strategy version in the Training Studio, then paper trade it."
            action={<Link href={`/agents/${agent.id}/studio`} className={buttonClass("primary")}>Open Training Studio</Link>}
          />
        </Card>
      ) : blocked ? (
        <Card>
          <EmptyState
            icon={GraduationCap}
            title={`Agent is ${agent.status} on-chain`}
            description={agent.status === "paused" ? "Resume it from the agent page to paper trade." : "Approve a new strategy version to bring it back to Training."}
            action={<Link href={`/agents/${agent.id}`} className={buttonClass("secondary")}>Agent page</Link>}
          />
        </Card>
      ) : tab === "replay" ? (
        <FastReplay agent={agent} version={version} />
      ) : (
        <LiveSession agent={agent} version={version} />
      )}

      <p className="text-center text-xs text-muted">Virtual funds only, no real money moves. {DISCLAIMER}</p>
    </div>
  );
}
