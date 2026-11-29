"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api/client";
import type { Agent, OnchainEvent } from "@/lib/agents/types";

export interface AgentDetail {
  agent: Agent;
  events: OnchainEvent[];
  latestStrategyHash: string | null;
  latestStrategyVersion: number | null;
}

export function useAgentDetail(id: string) {
  const [data, setData] = useState<AgentDetail | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      setData(await apiFetch<AgentDetail>(`/api/agents/${id}`));
    } catch (e) {
      setError({ status: e instanceof ApiError ? e.status : 500, message: (e as Error).message });
    }
  }, [id]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, reload, setData };
}
