"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";
import type { BacktestRun, BacktestSummary } from "@/lib/db/backtests";
import type { StrategyVersion } from "@/lib/db/strategies";

export interface RunRequest {
  token: string;
  timeframe?: string;
  days: 30 | 90 | 365;
  initialBalance: number;
  feePct: number;
  slippagePct: number;
  version?: number;
}

export function useBacktests(agentId: string) {
  const [agent, setAgent] = useState<Agent | null>(null);
  const [versions, setVersions] = useState<StrategyVersion[] | null>(null);
  const [runs, setRuns] = useState<BacktestSummary[]>([]);
  const [current, setCurrent] = useState<BacktestRun | null>(null);
  const [compare, setCompare] = useState<BacktestRun | null>(null);
  const [loadError, setLoadError] = useState<{ status: number; message: string } | null>(null);
  const [running, setRunning] = useState<"main" | "compare" | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [a, v, r] = await Promise.all([
        apiFetch<{ agent: Agent }>(`/api/agents/${agentId}`),
        apiFetch<{ versions: StrategyVersion[] }>(`/api/agents/${agentId}/strategies`),
        apiFetch<{ runs: BacktestSummary[] }>(`/api/agents/${agentId}/backtest`),
      ]);
      setAgent(a.agent);
      setVersions(v.versions);
      setRuns(r.runs);
    } catch (e) {
      setLoadError({ status: e instanceof ApiError ? e.status : 500, message: (e as Error).message });
    }
  }, [agentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (req: RunRequest, as: "main" | "compare" = "main") => {
    setRunning(as);
    setRunError(null);
    try {
      const { run: result } = await apiFetch<{ run: BacktestRun }>(`/api/agents/${agentId}/backtest`, { body: req });
      if (as === "main") {
        setCurrent(result);
        setCompare(null);
      } else setCompare(result);
      setRuns((r) => [result, ...r]);
      return result;
    } catch (e) {
      setRunError((e as Error).message);
      return null;
    } finally {
      setRunning(null);
    }
  };

  const open = async (id: string) => {
    setRunError(null);
    try {
      const { run: r } = await apiFetch<{ run: BacktestRun }>(`/api/agents/${agentId}/backtest?id=${id}`);
      setCurrent(r);
      setCompare(null);
    } catch (e) {
      setRunError((e as Error).message);
    }
  };

  return { agent, versions, runs, current, compare, setCompare, loadError, reload: load, running, runError, run, open };
}
