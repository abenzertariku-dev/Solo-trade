import "server-only";
import type { ProposedChange } from "@/lib/ai/parseStrategy";
import { db, DbError } from "./supabase";

export interface TrainingMessage {
  id: string;
  role: "user" | "agent";
  content: string;
  proposedChanges: ProposedChange[];
  clarifyingQuestion: string | null;
  createdAt: string;
}

interface Row {
  id: string;
  role: "user" | "agent";
  content: string;
  proposed_changes: { changes?: ProposedChange[]; clarifyingQuestion?: string | null } | null;
  created_at: string;
}

const toMessage = (r: Row): TrainingMessage => ({
  id: r.id,
  role: r.role,
  content: r.content,
  proposedChanges: r.proposed_changes?.changes ?? [],
  clarifyingQuestion: r.proposed_changes?.clarifyingQuestion ?? null,
  createdAt: r.created_at,
});

export async function listTrainingMessages(agentId: string, limit = 60): Promise<TrainingMessage[]> {
  const { data, error } = await db()
    .from("training_messages")
    .select()
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new DbError("list training messages", error);
  return (data as Row[]).map(toMessage).reverse();
}

export async function insertTrainingMessage(
  agentId: string,
  role: "user" | "agent",
  content: string,
  extra?: { changes: ProposedChange[]; clarifyingQuestion: string | null },
): Promise<TrainingMessage> {
  const { data, error } = await db()
    .from("training_messages")
    .insert({ agent_id: agentId, role, content, proposed_changes: extra ?? null })
    .select()
    .single();
  if (error) throw new DbError("insert training message", error);
  return toMessage(data as Row);
}
