import "server-only";
import { z } from "zod";
import type { EvaluationReport } from "@/lib/evaluation/evaluate";
import type { Metrics } from "@/lib/engine/metrics";
import { generateJSON } from "./provider";

const summarySchema = z.object({ summary: z.string() });

/** Deterministic fallback when the AI isn't available. */
export function plainSummary(report: EvaluationReport, m: Metrics | null): string {
  if (!m) return "There's no backtest of the current strategy version yet, so it can't be evaluated.";
  const verdict = report.passed ? "meets every eligibility criterion" : `doesn't meet ${report.remaining.length} criteria yet`;
  return `Over the evaluated backtest the strategy returned ${m.totalReturnPct.toFixed(2)}% (buy and hold: ${m.buyHoldReturnPct.toFixed(2)}%) across ${m.trades} trades, with a ${m.maxDrawdownPct.toFixed(2)}% max drawdown. It ${verdict}.`;
}

/** 2-3 sentence plain-English summary of an evaluation, written by the configured AI provider. */
export async function summarizeEvaluation(agentName: string, report: EvaluationReport, m: Metrics | null): Promise<{ text: string; ai: boolean }> {
  if (!m) return { text: plainSummary(report, m), ai: false };
  try {
    const { summary } = await generateJSON({
      system: `You write short, honest evaluation summaries for "${agentName}", a simulated AI trading agent in Solo Trade (virtual money only).
Write 2-3 plain sentences for a non-expert: what the results show, the main strength, the main risk, and whether it passed.
Never promise or predict future profits. Don't give financial advice. Use only the numbers provided. Reply as JSON { "summary": "..." }.`,
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            passed: report.passed,
            riskScore: report.riskScore,
            criteria: report.criteria.map((c) => ({ label: c.label, passed: c.passed, value: c.value })),
            metrics: {
              totalReturnPct: +m.totalReturnPct.toFixed(2),
              buyHoldReturnPct: +m.buyHoldReturnPct.toFixed(2),
              trades: m.trades,
              winRatePct: +m.winRatePct.toFixed(1),
              maxDrawdownPct: +m.maxDrawdownPct.toFixed(2),
              profitFactor: m.profitFactor === null ? "infinite" : +m.profitFactor.toFixed(2),
            },
          }),
        },
      ],
      schema: summarySchema,
      maxTokens: 600,
    });
    return { text: summary, ai: true };
  } catch (e) {
    console.warn("AI evaluation summary unavailable", e);
    return { text: plainSummary(report, m), ai: false };
  }
}
