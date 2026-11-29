"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { DISCLAIMER } from "@/components/backtest/BacktestView";
import { MetricsGrid } from "@/components/backtest/MetricsGrid";
import { useAgents } from "@/components/agents/AgentsProvider";
import { StatusBadge } from "@/components/agents/StatusBadge";
import { ExplorerLink } from "@/components/agents/TxLink";
import { useAgentTx } from "@/components/agents/useAgentTx";
import { Badge, VirtualFundsBadge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { useWalletPicker } from "@/components/wallet/WalletPicker";
import { apiFetch, ApiError } from "@/lib/api/client";
import type { Agent } from "@/lib/agents/types";
import type { EvaluationRecord } from "@/lib/db/evaluations";
import type { Metrics } from "@/lib/engine/metrics";
import type { EvaluationReport } from "@/lib/evaluation/evaluate";
import { friendlyTxError } from "@/lib/solana/errors";
import { cn } from "@/lib/utils/cn";

interface EvalResponse {
  report: EvaluationReport;
  metrics: Metrics | null;
  summary: { text: string; ai: boolean };
  chain: { status: Agent["status"] };
  submissions: EvaluationRecord[];
}

type Phase = "idle" | "preparing" | "signing" | "confirming" | "done" | "error";

export function EvaluationView({ agentId }: { agentId: string }) {
  const { agents, upsert } = useAgents();
  const tx = useAgentTx();
  const { openPicker } = useWalletPicker();
  const [data, setData] = useState<EvalResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [txError, setTxError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const agent = agents.find((a) => a.id === agentId);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiFetch<EvalResponse>(`/api/agents/${agentId}/evaluation`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [agentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!agent) return;
    setTxError(null);
    let stage: Phase = "preparing";
    try {
      setPhase(stage);
      const prep = await apiFetch<{ evaluationId: string; onchain: EvaluationReport["onchain"] }>(`/api/agents/${agentId}/evaluation`, {
        body: { action: "prepare" },
      });
      stage = "signing";
      setPhase(stage);
      const sig = await tx.submitEvaluation(agent.onchainAddress, prep.onchain!);
      setSignature(sig);
      stage = "confirming";
      setPhase(stage);
      let done: { agent: Agent } | null = null;
      for (let i = 0; i < 4 && !done; i++) {
        try {
          done = await apiFetch(`/api/agents/${agentId}/evaluation`, { body: { action: "confirm", evaluationId: prep.evaluationId, signature: sig } });
        } catch (e) {
          if (!(e instanceof ApiError) || e.status !== 409 || i === 3) throw e;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      if (done) upsert(done.agent);
      setPhase("done");
      void load();
    } catch (e) {
      setTxError(stage === "signing" || !(e instanceof ApiError) ? friendlyTxError(e) : (e as Error).message);
      setPhase("error");
    }
  };

  if (error) return <Card><ErrorState message={error} onRetry={load} /></Card>;
  if (!data || !agent) return <Skeleton className="h-96 rounded-2xl" />;

  const { report, metrics, summary } = data;
  const busy = phase === "preparing" || phase === "signing" || phase === "confirming";
  const canSubmit = report.passed && (agent.status === "training" || agent.status === "eligible");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={`/agents/${agent.id}`} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-text" aria-label="Back to agent">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold sm:text-2xl">Evaluation report</h1>
              <StatusBadge status={agent.status} />
            </div>
            <p className="text-sm text-muted">
              {agent.name}
              {report.strategyVersion ? ` · strategy v${report.strategyVersion}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {report.riskScore && (
            <Badge tone={report.riskScore === "Low" ? "up" : report.riskScore === "Medium" ? "warn" : "down"}>Risk: {report.riskScore}</Badge>
          )}
          <Badge tone={report.passed ? "up" : "neutral"}>{report.passed ? "All criteria passed" : `${report.remaining.length} to go`}</Badge>
        </div>
      </div>

      <Card>
        <CardHeader title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-[#b98aff]" /> Summary</span>} action={<span className="text-xs text-muted">{summary.ai ? "written by AI" : "generated from the numbers"}</span>} />
        <p className="text-sm leading-relaxed">{summary.text}</p>
      </Card>

      <Card>
        <CardHeader title="Criteria" />
        <ul className="divide-y divide-border">
          {report.criteria.map((c) => (
            <li key={c.id} className="flex items-start gap-3 py-3">
              {c.passed ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-up" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-down" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{c.label}</p>
                <p className="text-xs text-muted">needs {c.requirement}</p>
              </div>
              <span className={cn("tabular text-right text-sm", c.passed ? "text-text" : "text-down")}>{c.value}</span>
            </li>
          ))}
        </ul>
      </Card>

      {metrics && (
        <>
          <div className="flex items-center justify-between">
            <p className="label">Evaluated backtest</p>
            <VirtualFundsBadge />
          </div>
          <MetricsGrid m={metrics} />
        </>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Strengths" />
          {report.strengths.length ? (
            <ul className="space-y-1.5 text-sm">{report.strengths.map((s) => <li key={s} className="flex gap-2"><span className="text-up">+</span>{s}</li>)}</ul>
          ) : (
            <p className="text-sm text-muted">None yet.</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Weaknesses" />
          {report.weaknesses.length ? (
            <ul className="space-y-1.5 text-sm">{report.weaknesses.map((s) => <li key={s} className="flex gap-2"><span className="text-down">−</span>{s}</li>)}</ul>
          ) : (
            <p className="text-sm text-muted">None found.</p>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Submit on-chain" />
        {phase === "done" && signature ? (
          <p className="flex flex-wrap items-center gap-2 text-sm text-up">
            <ShieldCheck className="h-4 w-4" /> Evaluation recorded on Solana. The agent is now Eligible. <ExplorerLink value={signature} kind="tx" />
          </p>
        ) : report.passed ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Your wallet sends <code>submit_evaluation</code> with these metrics. The program re-checks them (≥ 10 trades, drawdown ≤ 20%, profit
              factor ≥ 1.1) and marks the agent <span className="text-up">Eligible</span>.
            </p>
            {report.onchain && (
              <p className="tabular text-xs text-muted">
                trades {report.onchain.trades} · return {report.onchain.returnBps} bps · max drawdown {report.onchain.maxDrawdownBps} bps · profit factor ×100{" "}
                {report.onchain.profitFactorX100}
              </p>
            )}
            {busy && (
              <p className="flex items-center gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin text-brand-2" />
                {phase === "preparing" ? "Re-checking the report…" : phase === "signing" ? "Approve in your wallet…" : "Confirming on Solana…"}
                {signature && <ExplorerLink value={signature} kind="tx" chars={4} />}
              </p>
            )}
            {txError && <p className="text-sm text-down">{txError}</p>}
            {!canSubmit ? (
              <p className="text-sm text-warn">The agent is {agent.status}. Resume it to submit.</p>
            ) : tx.ready ? (
              <Button onClick={submit} loading={busy}>
                <ShieldCheck className="h-4 w-4" /> Submit evaluation on-chain
              </Button>
            ) : (
              <Button onClick={openPicker}>Connect wallet to submit</Button>
            )}
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="text-muted">Remaining requirements:</p>
            <ul className="space-y-1">{report.remaining.map((r) => <li key={r}>• {r}</li>)}</ul>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href={`/agents/${agent.id}/backtest`} className={buttonClass("secondary", "sm")}>Run a 90-day or 1-year backtest</Link>
              <Link href={`/agents/${agent.id}/studio`} className={buttonClass("ghost", "sm")}>Refine in the Studio</Link>
            </div>
          </div>
        )}
        <p className="mt-4 border-t border-border pt-3 text-xs text-muted">
          Eligible does not enable real-money trading in this version. Metrics are self-reported by the owner. A verifier signer is on the roadmap.
        </p>
      </Card>

      {data.submissions.length > 0 && (
        <Card>
          <CardHeader title="On-chain submissions" />
          <ul className="divide-y divide-border text-sm">
            {data.submissions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  v{s.result.strategyVersion} · {new Date(s.createdAt).toLocaleString()}
                </span>
                {s.onchainSignature && <ExplorerLink value={s.onchainSignature} kind="tx" chars={4} />}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-center text-xs text-muted">{DISCLAIMER}</p>
    </div>
  );
}
