import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { z } from "zod";
import { loadOwnedAgent, type IdCtx } from "@/lib/api/agent-context";
import { HttpError, readJson, route } from "@/lib/api/http";
import { summarizeEvaluation } from "@/lib/ai/summaries";
import type { Agent } from "@/lib/agents/types";
import { recordOnchainEvent, updateAgentFromChain } from "@/lib/db/agents";
import { getBacktest, listBacktests } from "@/lib/db/backtests";
import { getEvaluation, insertEvaluation, listSubmittedEvaluations, markEvaluationSubmitted } from "@/lib/db/evaluations";
import { latestApprovedVersion } from "@/lib/db/strategies";
import { EVAL_THRESHOLDS } from "@/lib/evaluation/config";
import { evaluate } from "@/lib/evaluation/evaluate";
import { confirmedSlotForAccount, fetchChainAgentWithRetry } from "@/lib/solana/server";
import { txSignatureSchema } from "@/lib/validation/agent";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare") }),
  z.object({ action: z.literal("confirm"), evaluationId: z.uuid(), signature: txSignatureSchema }),
]);

/** Builds the report from the latest approved version, its longest backtest and the live chain account. */
async function buildReport(agent: Agent) {
  const [version, chain] = await Promise.all([
    latestApprovedVersion(agent.id),
    fetchChainAgentWithRetry(new PublicKey(agent.onchainAddress), 2),
  ]);
  if (!chain) throw new HttpError(404, "Agent account not found on-chain.");
  const runs = version ? (await listBacktests(agent.id, 50)).filter((r) => r.strategyVersion === version.version) : [];
  // Prefer a run that meets the length requirement, then the longest, then the newest.
  const best = [...runs].sort(
    (a, b) =>
      Number(b.params.days >= EVAL_THRESHOLDS.minBacktestDays) - Number(a.params.days >= EVAL_THRESHOLDS.minBacktestDays) ||
      b.params.days - a.params.days ||
      Date.parse(b.createdAt) - Date.parse(a.createdAt),
  )[0];
  const full = best ? await getBacktest(agent.id, best.id) : null;
  const report = evaluate({
    strategyVersion: version?.version ?? null,
    fingerprintMatches: Boolean(version && chain.strategyHash === version.hash && chain.strategyVersion === version.version),
    run: full
      ? { id: full.id, days: full.params.days, token: full.params.token, initialBalance: full.params.initialBalance, metrics: full.metrics, trades: full.trades }
      : null,
    limits: chain.limits,
  });
  return { report, metrics: full?.metrics ?? null, chain };
}

export const GET = route(async (_req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const { report, metrics, chain } = await buildReport(agent);
  const summary = await summarizeEvaluation(agent.name, report, metrics);
  return NextResponse.json({
    report,
    metrics,
    summary,
    thresholds: EVAL_THRESHOLDS,
    chain: { status: chain.status, evalTrades: chain.evalTrades, evalReturnBps: chain.evalReturnBps, evalMaxDrawdownBps: chain.evalMaxDrawdownBps, evalProfitFactorX100: chain.evalProfitFactorX100 },
    submissions: await listSubmittedEvaluations(agent.id),
  });
});

/**
 * prepare: recompute the report server-side; only a fully passing report can be submitted.
 * (wallet sends submit_evaluation with the returned metrics; the program re-checks thresholds)
 * confirm: check the tx touched this agent and the chain now holds these metrics + Eligible.
 */
export const POST = route(async (req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const body = bodySchema.parse(await readJson(req));

  if (body.action === "prepare") {
    if (agent.status !== "training" && agent.status !== "eligible") {
      throw new HttpError(409, `The agent is ${agent.status} on-chain. Resume it before submitting an evaluation.`);
    }
    const { report, metrics } = await buildReport(agent);
    if (!report.passed || !report.onchain) throw new HttpError(400, `Not eligible yet: ${report.remaining.join("; ")}`);
    const summary = await summarizeEvaluation(agent.name, report, metrics);
    const record = await insertEvaluation(agent.id, { ...report, summary: summary.text });
    return NextResponse.json({ evaluationId: record.id, onchain: report.onchain });
  }

  const record = await getEvaluation(agent.id, body.evaluationId);
  if (!record?.result.onchain) throw new HttpError(404, "Evaluation not found. Prepare it again.");
  if (record.onchainSignature) return NextResponse.json({ evaluation: record, agent });
  const slot = await confirmedSlotForAccount(body.signature, agent.onchainAddress);
  if (slot === null) throw new HttpError(409, "Transaction not confirmed for this agent yet. Retry in a few seconds.");
  const chain = await fetchChainAgentWithRetry(new PublicKey(agent.onchainAddress), 3);
  const m = record.result.onchain;
  if (
    !chain ||
    chain.status !== "eligible" ||
    chain.evalTrades !== m.trades ||
    chain.evalReturnBps !== m.returnBps ||
    chain.evalMaxDrawdownBps !== m.maxDrawdownBps ||
    chain.evalProfitFactorX100 !== m.profitFactorX100
  ) {
    throw new HttpError(409, "The on-chain record doesn't show this evaluation yet. Retry in a few seconds.");
  }
  const evaluation = await markEvaluationSubmitted(record.id, body.signature);
  await recordOnchainEvent(agent.id, "submit_evaluation", body.signature, slot);
  const updated = await updateAgentFromChain(agent.id, chain);
  return NextResponse.json({ evaluation, agent: updated });
});
