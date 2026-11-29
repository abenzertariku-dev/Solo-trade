"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Slider } from "@/components/ui/Slider";
import { useToast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/api/client";
import { bpsToPct, LIMIT_RANGES, pctToBps, type AgentLimits } from "@/lib/agents/limits";
import type { TokenSymbol } from "@/lib/agents/tokens";
import type { Agent } from "@/lib/agents/types";
import { friendlyTxError } from "@/lib/solana/errors";

/** Changes the agent's risk limits on-chain (update_limits), signed by the owner. */
export function UpdateLimitsDialog({
  open,
  onClose,
  agent,
  sendTx,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  agent: Agent;
  sendTx: (address: string, limits: AgentLimits, tokens: TokenSymbol[]) => Promise<string>;
  onUpdated: (agent: Agent) => void;
}) {
  const { toast } = useToast();
  const [limits, setLimits] = useState(agent.limits);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setLimits(agent.limits);
  }, [open, agent.limits]);

  const save = async () => {
    setBusy(true);
    try {
      const signature = await sendTx(agent.onchainAddress, limits, agent.allowedTokens as TokenSymbol[]);
      const { agent: updated } = await apiFetch<{ agent: Agent }>(`/api/agents/${agent.id}`, {
        method: "PATCH",
        body: { action: "sync", signature, kind: "update_limits" },
      });
      onUpdated(updated);
      toast({ kind: "success", title: "Limits updated on-chain" });
      onClose();
    } catch (e) {
      toast({ kind: "error", title: "Couldn't update limits", description: friendlyTxError(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? () => undefined : onClose} title="Update on-chain limits" description="Your wallet signs update_limits. The engine and the AI can never exceed these.">
      <div className="space-y-6">
        <Slider
          label="Max trade size"
          value={bpsToPct(limits.maxTradeBps)}
          {...LIMIT_RANGES.maxTradePct}
          format={(v) => `${v}%`}
          onChange={(v) => setLimits({ ...limits, maxTradeBps: pctToBps(v) })}
        />
        <Slider
          label="Max daily loss"
          value={bpsToPct(limits.maxDailyLossBps)}
          {...LIMIT_RANGES.maxDailyLossPct}
          format={(v) => `${v}%`}
          onChange={(v) => setLimits({ ...limits, maxDailyLossBps: pctToBps(v) })}
        />
        <Slider
          label="Max open positions"
          value={limits.maxOpenPositions}
          {...LIMIT_RANGES.maxOpenPositions}
          onChange={(v) => setLimits({ ...limits, maxOpenPositions: v })}
        />
        {agent.status === "eligible" && (
          <p className="text-xs text-warn">Changing limits moves an Eligible agent back to Training until it is re-evaluated.</p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy}>
            <ShieldCheck className="h-4 w-4" /> Update on-chain
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
