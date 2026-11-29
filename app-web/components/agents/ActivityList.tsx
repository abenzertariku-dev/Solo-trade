import { Activity } from "lucide-react";
import { EmptyState } from "@/components/ui/States";
import type { OnchainEvent } from "@/lib/agents/types";
import { ExplorerLink } from "./TxLink";

const KIND_LABEL: Record<string, string> = {
  register_agent: "Registered on-chain",
  set_status: "Status changed",
  emergency_stop: "Emergency stop",
  update_limits: "Limits updated",
  update_strategy: "Strategy fingerprint saved",
  submit_evaluation: "Evaluation submitted",
};

export function ActivityList({ events, showAgent = false }: { events: OnchainEvent[]; showAgent?: boolean }) {
  if (events.length === 0) {
    return (
      <EmptyState icon={Activity} title="No on-chain activity yet" description="Transactions appear here as they confirm." className="py-6" />
    );
  }
  return (
    <ul className="divide-y divide-border">
      {events.map((e) => (
        <li key={e.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {KIND_LABEL[e.kind] ?? e.kind}
              {showAgent && e.agentName && <span className="text-muted"> · {e.agentName}</span>}
            </p>
            <p className="text-xs text-muted">
              {new Date(e.createdAt).toLocaleString()}
              {e.slot !== null && ` · slot ${e.slot.toLocaleString()}`}
            </p>
          </div>
          <ExplorerLink value={e.signature} kind="tx" chars={4} />
        </li>
      ))}
    </ul>
  );
}
