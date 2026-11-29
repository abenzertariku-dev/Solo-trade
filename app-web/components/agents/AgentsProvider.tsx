"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";

interface AgentsApi {
  agents: Agent[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  upsert: (agent: Agent) => void;
}

const AgentsContext = createContext<AgentsApi | null>(null);

/** The signed-in user's agents, shared by the sidebar, dashboard and agent pages. */
export function AgentsProvider({ children }: { children: React.ReactNode }) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const { agents: list } = await apiFetch<{ agents: Agent[] }>("/api/agents");
      setAgents(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load agents");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const upsert = useCallback((agent: Agent) => {
    setAgents((prev) =>
      prev.some((a) => a.id === agent.id) ? prev.map((a) => (a.id === agent.id ? agent : a)) : [agent, ...prev],
    );
  }, []);

  const api = useMemo(() => ({ agents, loading, error, refresh, upsert }), [agents, loading, error, refresh, upsert]);
  return <AgentsContext.Provider value={api}>{children}</AgentsContext.Provider>;
}

export function useAgents(): AgentsApi {
  const ctx = useContext(AgentsContext);
  if (!ctx) throw new Error("useAgents must be used inside <AgentsProvider>");
  return ctx;
}
