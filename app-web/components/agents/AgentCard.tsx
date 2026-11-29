import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Agent } from "@/lib/agents/types";
import { bpsToPct } from "@/lib/agents/limits";
import { AgentAvatar } from "./AgentAvatar";
import { StatusBadge } from "./StatusBadge";

export function AgentCard({ agent, href }: { agent: Agent; href?: string }) {
  return (
    <Link
      href={href ?? `/agents/${agent.id}`}
      className="group flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-brand-2/40 hover:bg-[#16161a]"
    >
      <AgentAvatar avatar={agent.avatar} size={48} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-display text-base font-semibold">{agent.name}</p>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted">
          {agent.allowedTokens.join(" · ")} · max {bpsToPct(agent.limits.maxTradeBps)}% per trade
        </p>
      </div>
      <StatusBadge status={agent.status} />
      <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
