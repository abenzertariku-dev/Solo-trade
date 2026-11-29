import { Badge } from "@/components/ui/Badge";
import type { AgentStatus } from "@/lib/agents/types";

const STATUS: Record<AgentStatus, { label: string; tone: "info" | "up" | "warn" | "down" }> = {
  training: { label: "Training", tone: "info" },
  eligible: { label: "Eligible", tone: "up" },
  paused: { label: "Paused", tone: "warn" },
  stopped: { label: "Stopped", tone: "down" },
};

export function StatusBadge({ status }: { status: AgentStatus }) {
  const s = STATUS[status];
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}
