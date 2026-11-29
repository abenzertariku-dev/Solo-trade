"use client";

import Link from "next/link";
import { Bot, Plus } from "lucide-react";
import { AgentCard } from "@/components/agents/AgentCard";
import { useAgents } from "@/components/agents/AgentsProvider";
import { buttonClass } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";

export function DashboardAgents() {
  const { agents, loading, error, refresh } = useAgents();
  return (
    <Card>
      <CardHeader
        title="My agents"
        action={
          agents.length > 0 && (
            <Link href="/agents" className="text-sm text-[#b98aff] hover:underline">
              View all
            </Link>
          )
        }
      />
      {error ? (
        <ErrorState message={error} onRetry={refresh} className="py-4" />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      ) : agents.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No agents yet"
          description="Create an agent to get started."
          className="py-4"
          action={
            <Link href="/agents/new" className={buttonClass("primary", "sm")}>
              <Plus className="h-4 w-4" /> Create agent
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {agents.slice(0, 4).map((a) => (
            <AgentCard key={a.id} agent={a} />
          ))}
        </div>
      )}
    </Card>
  );
}
