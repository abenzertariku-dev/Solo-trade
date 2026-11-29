"use client";

import { useState } from "react";
import { OctagonX, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useWalletPicker } from "@/components/wallet/WalletPicker";
import { apiFetch } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";
import { friendlyTxError } from "@/lib/solana/errors";
import { useAgents } from "./AgentsProvider";
import { EmergencyStopDialog } from "./EmergencyStopDialog";
import { useAgentTx } from "./useAgentTx";

/** Pause / Resume / Emergency Stop. Each one sends a transaction, then re-syncs the app record from chain. */
export function AgentControls({ agent, onChanged }: { agent: Agent; onChanged: () => void }) {
  const tx = useAgentTx();
  const { upsert } = useAgents();
  const { toast } = useToast();
  const { openPicker } = useWalletPicker();
  const [busy, setBusy] = useState<"pause" | "stop" | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);

  const sync = async (signature: string, kind: "set_status" | "emergency_stop") => {
    const { agent: updated } = await apiFetch<{ agent: Agent }>(`/api/agents/${agent.id}`, {
      method: "PATCH",
      body: { action: "sync", signature, kind },
    });
    upsert(updated);
    onChanged();
  };

  /** Sends a tx, then syncs. A sync failure after a confirmed tx is reported separately. */
  const run = async (
    kind: "set_status" | "emergency_stop",
    send: () => Promise<string>,
    messages: { ok: string; fail: string },
  ): Promise<boolean> => {
    let signature: string;
    try {
      signature = await send();
    } catch (e) {
      toast({ kind: "error", title: messages.fail, description: friendlyTxError(e) });
      return false;
    }
    try {
      await sync(signature, kind);
      toast({ kind: "success", title: messages.ok });
    } catch (e) {
      toast({
        kind: "error",
        title: "Confirmed on-chain, but the app didn't update",
        description: `${(e as Error).message} Reload the page to re-sync.`,
      });
      onChanged();
    }
    return true;
  };

  const togglePause = async () => {
    const pausing = agent.status !== "paused";
    setBusy("pause");
    await run("set_status", () => tx.setPaused(agent.onchainAddress, pausing), {
      ok: pausing ? "Agent paused on-chain" : "Agent resumed (Training)",
      fail: pausing ? "Couldn't pause" : "Couldn't resume",
    });
    setBusy(null);
  };

  const stop = async () => {
    setBusy("stop");
    const sent = await run(
      "emergency_stop",
      async () => (await tx.emergencyStop([agent.onchainAddress]))[0].signature,
      { ok: "Emergency stop recorded on-chain", fail: "Emergency stop failed" },
    );
    if (sent) setConfirmStop(false);
    setBusy(null);
  };

  if (agent.status === "stopped") return null;
  if (!tx.ready) {
    return (
      <Button variant="secondary" size="sm" onClick={openPicker}>
        Connect wallet to manage
      </Button>
    );
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={togglePause} loading={busy === "pause"} disabled={busy !== null}>
        {agent.status === "paused" ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        {agent.status === "paused" ? "Resume" : "Pause"}
      </Button>
      <Button variant="danger" size="sm" onClick={() => setConfirmStop(true)} disabled={busy !== null}>
        <OctagonX className="h-4 w-4" /> Emergency stop
      </Button>
      <EmergencyStopDialog open={confirmStop} onClose={() => setConfirmStop(false)} onConfirm={stop} loading={busy === "stop"} />
    </>
  );
}
