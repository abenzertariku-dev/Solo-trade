"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, Plus } from "lucide-react";
import { AgentCard } from "@/components/agents/AgentCard";
import { useAgents } from "@/components/agents/AgentsProvider";
import { PageHeader } from "@/components/layout/AppShell";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";

/** Studio tab: jump to the last agent you trained, otherwise pick one. */
export default function StudioIndexPage() {
  const router = useRouter();
  const { agents, loading, error, refresh } = useAgents();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (loading) return;
    const last = localStorage.getItem("solo:lastStudioAgent");
    if (last && agents.some((a) => a.id === last)) router.replace(`/agents/${last}/studio`);
    else setChecked(true);
  }, [loading, agents, router]);

  return (
    <>
      <PageHeader title="Training Studio" subtitle="Pick an agent to teach." />
      {error ? (
        <Card>
          <ErrorState message={error} onRetry={refresh} />
        </Card>
      ) : !checked ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bot}
            title="No agents yet"
            description="Create an agent first, then teach it here."
            action={
              <Link href="/agents/new" className={buttonClass("primary")}>
                <Plus className="h-4 w-4" /> Create agent
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {agents.map((a) => (
            <AgentCard key={a.id} agent={a} href={`/agents/${a.id}/studio`} />
          ))}
        </div>
      )}
    </>
  );
}
