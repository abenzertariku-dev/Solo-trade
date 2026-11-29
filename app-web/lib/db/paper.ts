import "server-only";
import type { PaperSnapshot } from "@/lib/engine/paper";
import type { Position, Trade } from "@/lib/engine/simulator";
import { downsample } from "@/lib/engine/backtest";
import { db, DbError } from "./supabase";

export type PaperMode = "replay" | "live";

/** Session metadata + open positions, stored in paper_sessions.positions (jsonb). */
export interface SessionMeta {
  mode: PaperMode;
  token: string;
  strategyVersion: number;
  startedAt: number;
  endedAt?: number;
  open: Position[];
  tradeCount: number;
}

export interface PaperSession {
  id: string;
  status: "running" | "stopped";
  startBalance: number;
  balance: number;
  meta: SessionMeta;
  equity: { t: number; equity: number }[];
  createdAt: string;
  updatedAt: string;
}

interface Row {
  id: string;
  agent_id: string;
  status: "running" | "stopped";
  start_balance: number | string;
  balance: number | string;
  positions: SessionMeta;
  equity: { t: number; equity: number }[];
  created_at: string;
  updated_at: string;
}

const toSession = (r: Row): PaperSession => ({
  id: r.id,
  status: r.status,
  startBalance: Number(r.start_balance),
  balance: Number(r.balance),
  meta: r.positions,
  equity: r.equity ?? [],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function createSession(agentId: string, startBalance: number, meta: SessionMeta, status: "running" | "stopped") {
  const { data, error } = await db()
    .from("paper_sessions")
    .insert({ agent_id: agentId, status, start_balance: startBalance, balance: startBalance, positions: meta, equity: [] })
    .select()
    .single();
  if (error) throw new DbError("create paper session", error);
  return toSession(data as Row);
}

export async function getSession(agentId: string, id: string): Promise<PaperSession | null> {
  const { data, error } = await db().from("paper_sessions").select().eq("agent_id", agentId).eq("id", id).maybeSingle();
  if (error) throw new DbError("get paper session", error);
  return data ? toSession(data as Row) : null;
}

export async function listSessions(agentId: string, limit = 10): Promise<PaperSession[]> {
  const { data, error } = await db()
    .from("paper_sessions")
    .select()
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new DbError("list paper sessions", error);
  return (data as Row[]).map(toSession);
}

/** Writes the latest snapshot. When `final`, also records the closed trades and stops the session. */
export async function saveSnapshot(session: PaperSession, snap: PaperSnapshot, final: boolean): Promise<PaperSession> {
  const meta: SessionMeta = {
    ...session.meta,
    open: snap.openPositions,
    tradeCount: snap.trades.length,
    ...(final ? { endedAt: snap.lastBar?.t ?? Date.now() } : {}),
  };
  const { data, error } = await db()
    .from("paper_sessions")
    .update({
      balance: snap.balance,
      positions: meta,
      equity: downsample(snap.equity, 400),
      status: final ? "stopped" : "running",
      updated_at: new Date().toISOString(),
    })
    .eq("id", session.id)
    .select()
    .single();
  if (error) throw new DbError("save paper session", error);
  if (final && snap.trades.length) await insertTrades(session.id, session.meta.token, snap.trades);
  return toSession(data as Row);
}

async function insertTrades(sessionId: string, token: string, trades: Trade[]) {
  const { error: delErr } = await db().from("paper_trades").delete().eq("session_id", sessionId);
  if (delErr) throw new DbError("clear paper trades", delErr);
  const rows = trades.map((t) => ({
    session_id: sessionId,
    side: "long",
    token,
    qty: t.qty,
    entry_price: t.entryPrice,
    exit_price: t.exitPrice,
    pnl: t.pnl,
    reason_in: t.reasonIn,
    reason_out: t.reasonOut,
    opened_at: new Date(t.entryTime).toISOString(),
    closed_at: new Date(t.exitTime).toISOString(),
  }));
  const { error } = await db().from("paper_trades").insert(rows);
  if (error) throw new DbError("insert paper trades", error);
}

export interface PaperTradeRow {
  token: string;
  qty: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  reasonIn: string;
  reasonOut: string;
  openedAt: string;
  closedAt: string;
}

export async function listSessionTrades(sessionId: string): Promise<PaperTradeRow[]> {
  const { data, error } = await db().from("paper_trades").select().eq("session_id", sessionId).order("opened_at");
  if (error) throw new DbError("list paper trades", error);
  return (data as Record<string, string | number>[]).map((r) => ({
    token: String(r.token),
    qty: Number(r.qty),
    entryPrice: Number(r.entry_price),
    exitPrice: Number(r.exit_price),
    pnl: Number(r.pnl),
    reasonIn: String(r.reason_in),
    reasonOut: String(r.reason_out),
    openedAt: String(r.opened_at),
    closedAt: String(r.closed_at),
  }));
}

/** Total virtual balance across the user's agents: latest paper session per agent. */
export async function totalVirtualBalance(userId: string): Promise<{ total: number; start: number; sessions: number }> {
  const { data, error } = await db()
    .from("paper_sessions")
    .select("agent_id, balance, start_balance, created_at, agents!inner(user_id)")
    .eq("agents.user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new DbError("total virtual balance", error);
  const seen = new Set<string>();
  let total = 0;
  let start = 0;
  for (const r of data as { agent_id: string; balance: number | string; start_balance: number | string }[]) {
    if (seen.has(r.agent_id)) continue;
    seen.add(r.agent_id);
    total += Number(r.balance);
    start += Number(r.start_balance);
  }
  return { total, start, sessions: seen.size };
}
