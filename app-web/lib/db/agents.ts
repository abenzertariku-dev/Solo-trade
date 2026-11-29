import "server-only";
import type { Agent, AgentStatus, ChainAgent, OnchainEvent } from "@/lib/agents/types";
import type { AgentLimits, RiskLevel } from "@/lib/agents/limits";
import { symbolForMint } from "@/lib/agents/tokens";
import { db, DbError } from "./supabase";

interface AgentRow {
  id: string;
  user_id: string;
  name: string;
  avatar: string;
  onchain_address: string;
  agent_id_onchain: number | string;
  status: AgentStatus;
  risk_level: RiskLevel;
  limits: AgentLimits;
  allowed_tokens: string[];
  created_at: string;
  updated_at: string;
}

interface EventRow {
  id: string;
  agent_id: string;
  kind: string;
  signature: string;
  slot: number | string | null;
  created_at: string;
  agents?: { name: string } | null;
}

const toAgent = (r: AgentRow): Agent => ({
  id: r.id,
  name: r.name,
  avatar: r.avatar,
  onchainAddress: r.onchain_address,
  agentIdOnchain: Number(r.agent_id_onchain),
  status: r.status,
  riskLevel: r.risk_level,
  limits: r.limits,
  allowedTokens: r.allowed_tokens,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toEvent = (r: EventRow): OnchainEvent => ({
  id: r.id,
  agentId: r.agent_id,
  agentName: r.agents?.name,
  kind: r.kind,
  signature: r.signature,
  slot: r.slot === null ? null : Number(r.slot),
  createdAt: r.created_at,
});

/** Fields that always come from the chain account, never from the client. */
const chainFields = (c: ChainAgent) => ({
  name: c.name,
  status: c.status,
  limits: c.limits,
  allowed_tokens: c.allowedTokens.map(symbolForMint),
  updated_at: new Date().toISOString(),
});

export async function listAgents(userId: string): Promise<Agent[]> {
  const { data, error } = await db()
    .from("agents")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new DbError("list agents", error);
  return (data as AgentRow[]).map(toAgent);
}

export async function getAgent(userId: string, id: string): Promise<Agent | null> {
  const { data, error } = await db().from("agents").select().eq("user_id", userId).eq("id", id).maybeSingle();
  if (error) throw new DbError("get agent", error);
  return data ? toAgent(data as AgentRow) : null;
}

export async function findAgentByAddress(userId: string, address: string): Promise<Agent | null> {
  const { data, error } = await db()
    .from("agents")
    .select()
    .eq("user_id", userId)
    .eq("onchain_address", address)
    .maybeSingle();
  if (error) throw new DbError("find agent", error);
  return data ? toAgent(data as AgentRow) : null;
}

export async function insertAgent(
  userId: string,
  chain: ChainAgent,
  offchain: { avatar: string; riskLevel: string },
): Promise<Agent> {
  const { data, error } = await db()
    .from("agents")
    .insert({
      user_id: userId,
      onchain_address: chain.address,
      agent_id_onchain: chain.agentId,
      avatar: offchain.avatar,
      risk_level: offchain.riskLevel,
      ...chainFields(chain),
    })
    .select()
    .single();
  if (error?.code === "23505") {
    // A concurrent retry already saved it.
    const existing = await findAgentByAddress(userId, chain.address);
    if (existing) return existing;
  }
  if (error) throw new DbError("insert agent", error);
  return toAgent(data as AgentRow);
}

export async function updateAgentFromChain(id: string, chain: ChainAgent): Promise<Agent> {
  const { data, error } = await db().from("agents").update(chainFields(chain)).eq("id", id).select().single();
  if (error) throw new DbError("update agent", error);
  return toAgent(data as AgentRow);
}

export async function recordOnchainEvent(
  agentId: string,
  kind: string,
  signature: string,
  slot: number | null,
): Promise<void> {
  const { data: existing, error: findError } = await db()
    .from("onchain_events")
    .select("id")
    .eq("agent_id", agentId)
    .eq("signature", signature)
    .eq("kind", kind)
    .maybeSingle();
  if (findError) throw new DbError("find event", findError);
  if (existing) return;
  const { error } = await db().from("onchain_events").insert({ agent_id: agentId, kind, signature, slot });
  if (error) throw new DbError("insert event", error);
}

export async function listEventsForAgent(agentId: string, limit = 20): Promise<OnchainEvent[]> {
  const { data, error } = await db()
    .from("onchain_events")
    .select()
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new DbError("list events", error);
  return (data as EventRow[]).map(toEvent);
}

export async function listEventsForUser(userId: string, limit = 10): Promise<OnchainEvent[]> {
  const { data, error } = await db()
    .from("onchain_events")
    .select("*, agents!inner(name, user_id)")
    .eq("agents.user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new DbError("list user events", error);
  return (data as EventRow[]).map(toEvent);
}
