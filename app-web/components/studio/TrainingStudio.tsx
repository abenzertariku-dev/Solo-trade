"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, MessageSquareText, SlidersHorizontal } from "lucide-react";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { StatusBadge } from "@/components/agents/StatusBadge";
import { useAgents } from "@/components/agents/AgentsProvider";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { bpsToPct } from "@/lib/agents/limits";
import { cn } from "@/lib/utils/cn";
import { ChatPanel } from "./ChatPanel";
import { StrategyPanel } from "./StrategyPanel";
import { UpdateLimitsDialog } from "./UpdateLimitsDialog";
import { useStudio } from "./useStudio";

export function TrainingStudio({ agentId }: { agentId: string }) {
  const studio = useStudio(agentId);
  const { upsert } = useAgents();
  const [tab, setTab] = useState<"chat" | "strategy">("chat");
  const [limitsOpen, setLimitsOpen] = useState(false);
  const { agent, draft, loadError } = studio;

  if (loadError) {
    return (
      <Card>
        {loadError.status === 404 ? (
          <EmptyState
            icon={Bot}
            title="Agent not found"
            action={<Link href="/agents" className={buttonClass("secondary")}>Back to agents</Link>}
          />
        ) : (
          <ErrorState message={loadError.message} onRetry={studio.reload} />
        )}
      </Card>
    );
  }

  if (!agent || !draft) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-[560px] rounded-2xl" />
        <Skeleton className="h-[560px] rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={`/agents/${agent.id}`} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-text" aria-label="Back to agent">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <AgentAvatar avatar={agent.avatar} size={44} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold sm:text-2xl">Training Studio</h1>
              <StatusBadge status={agent.status} />
            </div>
            <p className="text-sm text-muted">
              {agent.name} · on-chain limits {bpsToPct(agent.limits.maxTradeBps)}% / trade · {bpsToPct(agent.limits.maxDailyLossBps)}% / day ·{" "}
              {agent.limits.maxOpenPositions} open{" "}
              {studio.txReady && agent.status !== "stopped" && (
                <button type="button" onClick={() => setLimitsOpen(true)} className="text-[#b98aff] hover:underline">
                  Edit
                </button>
              )}
            </p>
          </div>
        </div>
        <Tabs
          className="lg:hidden"
          value={tab}
          onChange={setTab}
          items={[
            { value: "chat", label: <span className="flex items-center gap-1.5"><MessageSquareText className="h-3.5 w-3.5" /> Chat</span> },
            { value: "strategy", label: <span className="flex items-center gap-1.5"><SlidersHorizontal className="h-3.5 w-3.5" /> Strategy</span> },
          ]}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className={cn("flex h-[calc(100dvh-220px)] min-h-[520px] flex-col p-0 sm:p-0", tab !== "chat" && "hidden lg:flex")}>
          <ChatPanel studio={studio} onUpdateLimits={() => setLimitsOpen(true)} />
        </Card>
        <Card className={cn("lg:h-[calc(100dvh-220px)] lg:min-h-[520px] lg:overflow-y-auto", tab !== "strategy" && "hidden lg:block")}>
          <StrategyPanel studio={studio} />
        </Card>
      </div>

      <UpdateLimitsDialog
        open={limitsOpen}
        onClose={() => setLimitsOpen(false)}
        agent={agent}
        sendTx={studio.updateLimitsTx}
        onUpdated={(a) => {
          upsert(a);
          void studio.reload();
        }}
      />
    </div>
  );
}
