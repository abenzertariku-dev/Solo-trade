import { CheckCircle2, Loader2 } from "lucide-react";
import { bpsToPct, RISK_PRESETS } from "@/lib/agents/limits";
import { AgentAvatar } from "../AgentAvatar";
import { ExplorerLink } from "../TxLink";
import type { AgentDraft } from "./types";

export type RegisterPhase = "idle" | "signing" | "saving" | "done" | "error";

const PHASE_TEXT: Record<Exclude<RegisterPhase, "idle" | "error">, string> = {
  signing: "Approve in your wallet, then wait for Solana to confirm…",
  saving: "Confirmed. Saving your agent…",
  done: "Agent registered on-chain",
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-sm text-muted">{label}</span>
      <span className="tabular text-right text-sm font-medium">{value}</span>
    </div>
  );
}

export function StepReview({
  draft,
  phase,
  signature,
  error,
}: {
  draft: AgentDraft;
  phase: RegisterPhase;
  signature: string | null;
  error: string | null;
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <AgentAvatar avatar={draft.avatar} size={56} />
        <div>
          <p className="font-display text-xl font-semibold">{draft.name.trim()}</p>
          <p className="text-sm text-muted">{RISK_PRESETS[draft.riskLevel].label} risk</p>
        </div>
      </div>

      <div className="divide-y divide-border rounded-2xl border border-border bg-surface-2/50 px-4">
        <Row label="Tokens" value={draft.tokens.join(", ")} />
        <Row label="Max trade size" value={`${bpsToPct(draft.limits.maxTradeBps)}%`} />
        <Row label="Max daily loss" value={`${bpsToPct(draft.limits.maxDailyLossBps)}%`} />
        <Row label="Max open positions" value={draft.limits.maxOpenPositions} />
        <Row label="Network" value="Solana devnet" />
      </div>

      {phase !== "idle" && phase !== "error" && (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-2 p-4">
          {phase === "done" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-up" />
          ) : (
            <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-brand-2" />
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium">{PHASE_TEXT[phase]}</p>
            {signature && (
              <p className="mt-1 text-xs text-muted">
                Signature <ExplorerLink value={signature} kind="tx" />
              </p>
            )}
          </div>
        </div>
      )}
      {error && <p className="rounded-xl border border-down/30 bg-down/5 p-3 text-sm text-down">{error}</p>}
      <p className="text-xs text-muted">
        Registering creates your agent&apos;s account on Solana devnet. It costs about 0.003 devnet SOL in rent
        plus a small fee.
      </p>
    </div>
  );
}
