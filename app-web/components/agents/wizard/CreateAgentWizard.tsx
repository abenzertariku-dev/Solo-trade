"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { useWalletPicker } from "@/components/wallet/WalletPicker";
import { apiFetch } from "@/lib/api/client";
import { isValidLimits, RISK_PRESETS } from "@/lib/agents/limits";
import type { Agent } from "@/lib/agents/types";
import { newAgentId } from "@/lib/solana/program";
import { friendlyTxError } from "@/lib/solana/errors";
import { agentNameSchema } from "@/lib/validation/agent";
import { cn } from "@/lib/utils/cn";
import { useAgents } from "../AgentsProvider";
import { useAgentTx } from "../useAgentTx";
import { StepIdentity } from "./StepIdentity";
import { StepReview, type RegisterPhase } from "./StepReview";
import { StepRisk } from "./StepRisk";
import type { AgentDraft, DraftUpdate } from "./types";

const STEPS = ["Identity", "Market & risk", "Review"] as const;

export function CreateAgentWizard() {
  const router = useRouter();
  const { toast } = useToast();
  const { openPicker } = useWalletPicker();
  const { upsert } = useAgents();
  const tx = useAgentTx();

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<AgentDraft>({
    name: "",
    avatar: "orbit",
    tokens: ["SOL"],
    riskLevel: "balanced",
    limits: { ...RISK_PRESETS.balanced.limits },
  });
  const [nameError, setNameError] = useState<string>();
  const [phase, setPhase] = useState<RegisterPhase>("idle");
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Fixed per wizard run: a retry after a failed save reuses the same on-chain account.
  const agentId = useRef(newAgentId());
  const registered = useRef(false);

  const update: DraftUpdate = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const busy = phase === "signing" || phase === "saving";

  const next = () => {
    if (step === 0) {
      const parsed = agentNameSchema.safeParse(draft.name);
      if (!parsed.success) return setNameError(parsed.error.issues[0]?.message);
      setNameError(undefined);
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const save = async (sig: string | null) => {
    setPhase("saving");
    const { agent } = await apiFetch<{ agent: Agent }>("/api/agents", {
      body: {
        agentIdOnchain: agentId.current,
        avatar: draft.avatar,
        riskLevel: draft.riskLevel,
        ...(sig ? { signature: sig } : {}),
      },
    });
    upsert(agent);
    setPhase("done");
    toast({ kind: "success", title: "Agent registered on-chain", description: agent.name });
    router.push(`/agents/${agent.id}`);
  };

  const register = async () => {
    setError(null);
    if (!isValidLimits(draft.limits)) return setError("Limits are out of range.");
    try {
      let sig = signature;
      if (!registered.current) {
        setPhase("signing");
        try {
          sig = await tx.registerAgent(agentId.current, draft.name.trim(), draft.limits, draft.tokens);
          setSignature(sig);
        } catch (e) {
          // The account may already exist if an earlier attempt landed but timed out client-side.
          if (!/already in use/i.test(String((e as Error)?.message))) throw e;
        }
        registered.current = true;
      }
      await save(sig);
    } catch (e) {
      setPhase("error");
      setError(registered.current ? `Saved on-chain, but the app couldn't record it: ${(e as Error).message}` : friendlyTxError(e));
    }
  };

  return (
    <Card className="mx-auto max-w-2xl p-5 sm:p-7">
      <ol className="mb-7 flex items-center gap-2">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                i <= step ? "bg-brand text-white" : "bg-surface-2 text-muted",
              )}
            >
              {i + 1}
            </span>
            <span className={cn("hidden text-sm sm:inline", i === step ? "text-text" : "text-muted")}>{label}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
          </li>
        ))}
      </ol>

      {step === 0 && <StepIdentity draft={draft} update={update} nameError={nameError} />}
      {step === 1 && <StepRisk draft={draft} update={update} />}
      {step === 2 && <StepReview draft={draft} phase={phase} signature={signature} error={error} />}

      <div className="mt-8 flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || busy || registered.current}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {step < 2 ? (
          <Button onClick={next}>
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        ) : !tx.ready ? (
          <Button onClick={openPicker}>Connect wallet</Button>
        ) : (
          <Button onClick={register} loading={busy} disabled={phase === "done"}>
            <ShieldCheck className="h-4 w-4" />
            {registered.current ? "Retry saving" : "Register agent"}
          </Button>
        )}
      </div>
    </Card>
  );
}
