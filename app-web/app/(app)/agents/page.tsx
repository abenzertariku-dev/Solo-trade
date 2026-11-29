"use client";

import Link from "next/link";
import { Bot, Plus } from "lucide-react";
import { AgentCard } from "@/components/agents/AgentCard";
import { useAgents } from "@/components/agents/AgentsProvider";
import { PageHeader } from "@/components/layout/AppShell";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";

export default function AgentsPage() {
  const { agents, loading, error, refresh } = useAgents();
  const create = (
    <Link href="/agents/new" className={buttonClass("primary", "md")}>
      <Plus className="h-4 w-4" /> Create agent
    </Link>
  );

  return (
    <>
      <PageHeader title="Agents" subtitle="Your AI trading agents and their on-chain status." actions={agents.length > 0 ? create : undefined} />
      {error ? (
        <Card>
          <ErrorState message={error} onRetry={refresh} />
        </Card>
      ) : loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bot}
            title="No agents yet"
            description="Create your first agent. Its owner, risk limits and status are recorded on Solana devnet."
            action={create}
          />
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {agents.map((a) => (
            <AgentCard key={a.id} agent={a} />
          ))}
        </div>
      )}
    </>
  );
}
