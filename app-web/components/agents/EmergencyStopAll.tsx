"use client";

import { useState } from "react";
import { OctagonX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";
import { friendlyTxError } from "@/lib/solana/errors";
import { cn } from "@/lib/utils/cn";
import { useAgents } from "./AgentsProvider";
import { EmergencyStopDialog } from "./EmergencyStopDialog";
import { useAgentTx } from "./useAgentTx";

/** Stops every non-stopped agent on-chain (batched, so usually one wallet approval). Hidden when there is nothing to stop. */
export function EmergencyStopAll({ className }: { className?: string }) {
  const { agents, upsert, refresh } = useAgents();
  const tx = useAgentTx();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const active = agents.filter((a) => a.status !== "stopped");
  if (active.length === 0 || !tx.ready) return null;

  const stopAll = async () => {
    setBusy(true);
    try {
      const byAddress = new Map(active.map((a) => [a.onchainAddress, a]));
      const batches = await tx.emergencyStop(active.map((a) => a.onchainAddress));
      for (const { signature, agents: addresses } of batches) {
        for (const address of addresses) {
          const agent = byAddress.get(address);
          if (!agent) continue;
          const { agent: updated } = await apiFetch<{ agent: Agent }>(`/api/agents/${agent.id}`, {
            method: "PATCH",
            body: { action: "sync", signature, kind: "emergency_stop" },
          }).catch(() => ({ agent: { ...agent, status: "stopped" as const } }));
          upsert(updated);
        }
      }
      setOpen(false);
      toast({ kind: "success", title: `Emergency stop recorded for ${active.length} agent${active.length > 1 ? "s" : ""}` });
    } catch (e) {
      toast({ kind: "error", title: "Emergency stop failed", description: friendlyTxError(e) });
      void refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="danger" size="sm" className={cn("w-full", className)} onClick={() => setOpen(true)}>
        <OctagonX className="h-4 w-4" /> Emergency Stop All
      </Button>
      <EmergencyStopDialog open={open} onClose={() => setOpen(false)} onConfirm={stopAll} loading={busy} count={active.length} />
    </>
  );
}
