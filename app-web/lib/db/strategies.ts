import "server-only";
import type { Strategy } from "@/lib/validation/strategy";
import { db, DbError } from "./supabase";

export interface StrategyVersion {
  id: string;
  version: number;
  strategy: Strategy;
  hash: string;
  approved: boolean;
  onchainSignature: string | null;
  createdAt: string;
}

interface Row {
  id: string;
  version: number;
  strategy: Strategy;
  hash: string;
  approved: boolean;
  onchain_signature: string | null;
  created_at: string;
}

const toVersion = (r: Row): StrategyVersion => ({
  id: r.id,
  version: r.version,
  strategy: r.strategy,
  hash: r.hash,
  approved: r.approved,
  onchainSignature: r.onchain_signature,
  createdAt: r.created_at,
});

export async function listApprovedVersions(agentId: string): Promise<StrategyVersion[]> {
  const { data, error } = await db()
    .from("strategy_versions")
    .select()
    .eq("agent_id", agentId)
    .eq("approved", true)
    .order("version", { ascending: false });
  if (error) throw new DbError("list strategy versions", error);
  return (data as Row[]).map(toVersion);
}

export async function latestApprovedVersion(agentId: string): Promise<StrategyVersion | null> {
  const { data, error } = await db()
    .from("strategy_versions")
    .select()
    .eq("agent_id", agentId)
    .eq("approved", true)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new DbError("latest strategy version", error);
  return data ? toVersion(data as Row) : null;
}

/** Replaces any unconfirmed draft with a new pending version awaiting its on-chain transaction. */
export async function insertPendingVersion(
  agentId: string,
  version: number,
  strategy: Strategy,
  hash: string,
): Promise<StrategyVersion> {
  const { error: delError } = await db().from("strategy_versions").delete().eq("agent_id", agentId).eq("approved", false);
  if (delError) throw new DbError("clear pending versions", delError);
  const { data, error } = await db()
    .from("strategy_versions")
    .insert({ agent_id: agentId, version, strategy, hash, approved: false })
    .select()
    .single();
  if (error) throw new DbError("insert strategy version", error);
  return toVersion(data as Row);
}

export async function getVersion(agentId: string, version: number): Promise<StrategyVersion | null> {
  const { data, error } = await db()
    .from("strategy_versions")
    .select()
    .eq("agent_id", agentId)
    .eq("version", version)
    .maybeSingle();
  if (error) throw new DbError("get strategy version", error);
  return data ? toVersion(data as Row) : null;
}

export async function markApproved(id: string, signature: string): Promise<StrategyVersion> {
  const { data, error } = await db()
    .from("strategy_versions")
    .update({ approved: true, onchain_signature: signature })
    .eq("id", id)
    .select()
    .single();
  if (error) throw new DbError("approve strategy version", error);
  return toVersion(data as Row);
}
