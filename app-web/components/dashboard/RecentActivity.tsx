"use client";

import { useCallback, useEffect, useState } from "react";
import { ActivityList } from "@/components/agents/ActivityList";
import { useAgents } from "@/components/agents/AgentsProvider";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { apiFetch } from "@/lib/api/client";
import type { OnchainEvent } from "@/lib/agents/types";

export function RecentActivity() {
  const { agents } = useAgents();
  const [events, setEvents] = useState<OnchainEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setEvents((await apiFetch<{ events: OnchainEvent[] }>("/api/activity")).events);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  // Reload when agents change (e.g. after an emergency stop from the sidebar).
  const statusKey = agents.map((a) => `${a.id}:${a.status}`).join(",");
  useEffect(() => {
    void load();
  }, [load, statusKey]);

  return (
    <Card>
      <CardHeader title="Recent on-chain activity" />
      {error ? (
        <ErrorState message={error} onRetry={load} className="py-4" />
      ) : events === null ? (
        <div className="space-y-3">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : (
        <ActivityList events={events} showAgent />
      )}
    </Card>
  );
}
