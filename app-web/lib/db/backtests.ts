import "server-only";
import type { BacktestResult, CurvePoint } from "@/lib/engine/backtest";
import type { Metrics } from "@/lib/engine/metrics";
import type { Trade } from "@/lib/engine/simulator";
import { db, DbError } from "./supabase";

export interface BacktestParams {
  token: string;
  timeframe: string;
  days: number;
  from: number;
  to: number;
  initialBalance: number;
  feePct: number;
  slippagePct: number;
  source: string;
  bars: number;
  riskBlocks: number;
}

export interface BacktestSummary {
  id: string;
  strategyVersion: number;
  params: BacktestParams;
  metrics: Metrics;
  createdAt: string;
}

export interface BacktestRun extends BacktestSummary {
  curve: CurvePoint[];
  trades: Trade[];
}

interface Row {
  id: string;
  strategy_version: number;
  params: BacktestParams;
  metrics: Metrics;
  equity?: CurvePoint[];
  trades?: Trade[];
  created_at: string;
}

const toSummary = (r: Row): BacktestSummary => ({
  id: r.id,
  strategyVersion: r.strategy_version,
  params: r.params,
  metrics: r.metrics,
  createdAt: r.created_at,
});

const toRun = (r: Row): BacktestRun => ({ ...toSummary(r), curve: r.equity ?? [], trades: r.trades ?? [] });

export async function insertBacktest(
  agentId: string,
  strategyVersion: number,
  params: BacktestParams,
  result: BacktestResult,
): Promise<BacktestRun> {
  const { data, error } = await db()
    .from("backtests")
    .insert({
      agent_id: agentId,
      strategy_version: strategyVersion,
      params,
      metrics: result.metrics,
      equity: result.curve,
      trades: result.trades,
    })
    .select()
    .single();
  if (error) throw new DbError("insert backtest", error);
  return toRun(data as Row);
}

export async function listBacktests(agentId: string, limit = 20): Promise<BacktestSummary[]> {
  const { data, error } = await db()
    .from("backtests")
    .select("id,strategy_version,params,metrics,created_at")
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new DbError("list backtests", error);
  return (data as Row[]).map(toSummary);
}

export async function getBacktest(agentId: string, id: string): Promise<BacktestRun | null> {
  const { data, error } = await db().from("backtests").select().eq("agent_id", agentId).eq("id", id).maybeSingle();
  if (error) throw new DbError("get backtest", error);
  return data ? toRun(data as Row) : null;
}
