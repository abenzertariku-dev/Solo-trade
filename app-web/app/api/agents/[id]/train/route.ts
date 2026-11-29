import { NextResponse } from "next/server";
import { z } from "zod";
import { loadOwnedAgent, type IdCtx } from "@/lib/api/agent-context";
import { HttpError, readJson, route } from "@/lib/api/http";
import { runTrainingTurn } from "@/lib/ai/parseStrategy";
import { aiStatus, type ChatTurn } from "@/lib/ai/provider";
import { insertTrainingMessage, listTrainingMessages, type TrainingMessage } from "@/lib/db/training";
import { strategySchema } from "@/lib/validation/strategy";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const trainBodySchema = z.object({
  message: z.string().trim().min(1, "Type an instruction").max(1000, "Keep instructions under 1000 characters"),
  strategy: strategySchema,
});

/** Prior turns as the model saw them: user text, and the agent's structured reply as JSON. */
function toHistory(messages: TrainingMessage[]): ChatTurn[] {
  return messages.slice(-16).map((m) =>
    m.role === "user"
      ? { role: "user", content: m.content }
      : {
          role: "assistant",
          content: JSON.stringify({
            understanding: m.content,
            proposedChanges: m.proposedChanges.map(({ action, rule, reason }) => ({ action, rule, reason })),
            clarifyingQuestion: m.clarifyingQuestion,
          }),
        },
  );
}

export const GET = route(async (_req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const status = aiStatus();
  return NextResponse.json({
    messages: await listTrainingMessages(agent.id),
    ai: { configured: status.configured, model: status.model, reason: status.reason ?? null },
  });
});

export const POST = route(async (req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  // Training is allowed even when Stopped: approving a new version is the documented way out.
  const status = aiStatus();
  if (!status.configured) throw new HttpError(503, `AI is not configured: ${status.reason}`);

  const body = trainBodySchema.parse(await readJson(req));
  const history = toHistory(await listTrainingMessages(agent.id, 16));

  const result = await runTrainingTurn({
    agentName: agent.name,
    history,
    message: body.message,
    strategy: body.strategy,
    limits: agent.limits,
    allowedTokens: agent.allowedTokens,
  });

  // Only persist the turn once the model produced a valid reply.
  const userMessage = await insertTrainingMessage(agent.id, "user", body.message);
  const agentMessage = await insertTrainingMessage(agent.id, "agent", result.understanding, {
    changes: result.proposedChanges,
    clarifyingQuestion: result.clarifyingQuestion,
  });
  return NextResponse.json({ userMessage, agentMessage });
});
