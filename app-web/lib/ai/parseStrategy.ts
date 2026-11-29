import "server-only";
import { z } from "zod";
import type { AgentLimits } from "@/lib/agents/limits";
import { changeSchema, type StrategyChange } from "@/lib/strategy/changes";
import { clampChange } from "@/lib/strategy/clamp";
import type { Strategy } from "@/lib/validation/strategy";
import { AIError, generateJSON, type ChatTurn } from "./provider";
import { trainingContext, trainingSystemPrompt } from "./prompts";

export const trainingReplySchema = z.object({
  understanding: z.string(),
  proposedChanges: z.array(changeSchema),
  clarifyingQuestion: z.string().nullable(),
});

export type TrainingReply = z.infer<typeof trainingReplySchema>;

export interface ProposedChange extends StrategyChange {
  /** Set when the value was capped to the on-chain limits. */
  warning?: string;
}

export interface TrainingResult {
  understanding: string;
  clarifyingQuestion: string | null;
  proposedChanges: ProposedChange[];
}

export interface TrainInput {
  agentName: string;
  history: ChatTurn[];
  message: string;
  strategy: Strategy;
  limits: AgentLimits;
  allowedTokens: string[];
}

/**
 * One Training Studio turn: ask the model for structured changes, retry once if the output
 * fails validation, then clamp every value to the on-chain limits in code.
 */
export async function runTrainingTurn(input: TrainInput): Promise<TrainingResult> {
  const system = trainingSystemPrompt(input.agentName);
  const messages: ChatTurn[] = [
    ...input.history,
    { role: "user", content: trainingContext(input.strategy, input.limits, input.allowedTokens, input.message) },
  ];

  let reply: TrainingReply;
  try {
    reply = await generateJSON({ system, messages, schema: trainingReplySchema });
  } catch (err) {
    if (!(err instanceof AIError) || err.kind !== "invalid_output") throw err;
    // One retry, telling the model exactly what was wrong.
    reply = await generateJSON({
      system,
      messages: [
        ...messages,
        { role: "assistant", content: "(previous reply was invalid)" },
        {
          role: "user",
          content: `Your previous reply failed validation: ${err.message}. Reply again with valid JSON in the required shape, using only the documented rule kinds and fields.`,
        },
      ],
      schema: trainingReplySchema,
    });
  }

  return {
    understanding: reply.understanding,
    clarifyingQuestion: reply.clarifyingQuestion,
    proposedChanges: clampProposals(reply.proposedChanges, input.limits, input.allowedTokens),
  };
}

/** Exported for tests: the clamp runs regardless of what the model said. */
export function clampProposals(changes: StrategyChange[], limits: AgentLimits, allowedTokens: string[]): ProposedChange[] {
  return changes.map((c) => {
    const { change, warning } = clampChange(c, { limits, allowedTokens });
    return warning ? { ...change, warning } : change;
  });
}
