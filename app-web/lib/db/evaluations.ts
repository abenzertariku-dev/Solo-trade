import "server-only";
import type { EvaluationReport } from "@/lib/evaluation/evaluate";
import { db, DbError } from "./supabase";

export interface EvaluationRecord {
  id: string;
  result: EvaluationReport & { summary?: string };
  passed: boolean;
  onchainSignature: string | null;
  createdAt: string;
}

interface Row {
  id: string;
  result: EvaluationRecord["result"];
  passed: boolean;
  onchain_signature: string | null;
  created_at: string;
}

const toRecord = (r: Row): EvaluationRecord => ({
  id: r.id,
  result: r.result,
  passed: r.passed,
  onchainSignature: r.onchain_signature,
  createdAt: r.created_at,
});

export async function insertEvaluation(agentId: string, result: EvaluationRecord["result"]): Promise<EvaluationRecord> {
  const { data, error } = await db()
    .from("evaluations")
    .insert({ agent_id: agentId, result, passed: result.passed })
    .select()
    .single();
  if (error) throw new DbError("insert evaluation", error);
  return toRecord(data as Row);
}

export async function getEvaluation(agentId: string, id: string): Promise<EvaluationRecord | null> {
  const { data, error } = await db().from("evaluations").select().eq("agent_id", agentId).eq("id", id).maybeSingle();
  if (error) throw new DbError("get evaluation", error);
  return data ? toRecord(data as Row) : null;
}

export async function markEvaluationSubmitted(id: string, signature: string): Promise<EvaluationRecord> {
  const { data, error } = await db().from("evaluations").update({ onchain_signature: signature }).eq("id", id).select().single();
  if (error) throw new DbError("mark evaluation submitted", error);
  return toRecord(data as Row);
}

export async function listSubmittedEvaluations(agentId: string): Promise<EvaluationRecord[]> {
  const { data, error } = await db()
    .from("evaluations")
    .select()
    .eq("agent_id", agentId)
    .not("onchain_signature", "is", null)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new DbError("list evaluations", error);
  return (data as Row[]).map(toRecord);
}
