import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { ConfigError } from "@/lib/env";

/** Provider-agnostic contract the rest of the app uses. */
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface GenerateJSONArgs<S extends z.ZodType> {
  system: string;
  messages: ChatTurn[];
  schema: S;
  maxTokens?: number;
}

export class AIError extends Error {
  constructor(
    message: string,
    public readonly kind: "refusal" | "invalid_output" | "unavailable" | "rate_limited",
  ) {
    super(message);
    this.name = "AIError";
  }
}

const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

export function aiStatus(): { configured: boolean; provider: string; model: string | null; reason?: string } {
  const provider = process.env.AI_PROVIDER || "anthropic";
  if (provider === "anthropic") {
    if (!process.env.ANTHROPIC_API_KEY) return { configured: false, provider, model: null, reason: "ANTHROPIC_API_KEY is not set" };
    return { configured: true, provider, model: process.env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL };
  }
  if (provider === "openai") {
    return { configured: false, provider, model: null, reason: "The OpenAI provider is not implemented in this build. Set AI_PROVIDER=anthropic." };
  }
  return { configured: false, provider, model: null, reason: `Unknown AI_PROVIDER "${provider}"` };
}

let anthropic: Anthropic | null = null;
function anthropicClient(): Anthropic {
  if (!anthropic) anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 90_000 });
  return anthropic;
}

/** Returns JSON matching `schema` (structured outputs + zod validation), or throws AIError. */
export async function generateJSON<S extends z.ZodType>(args: GenerateJSONArgs<S>): Promise<z.infer<S>> {
  const status = aiStatus();
  if (!status.configured || !status.model) throw new ConfigError(status.reason ?? "AI provider");

  try {
    const response = await anthropicClient().beta.messages.parse({
      model: status.model,
      max_tokens: args.maxTokens ?? 8000,
      // Stable system prompt first so it is cached across turns.
      system: [{ type: "text", text: args.system, cache_control: { type: "ephemeral" } }],
      messages: args.messages,
      output_config: {
        effort: (process.env.ANTHROPIC_EFFORT as "low" | "medium" | "high" | undefined) || "low",
        format: betaZodOutputFormat(args.schema),
      },
      // If a safety classifier declines, the API re-runs the request on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });

    if (response.stop_reason === "refusal") {
      throw new AIError("The model declined this request.", "refusal");
    }
    if (response.stop_reason === "max_tokens") {
      throw new AIError("The response was too long. Try a shorter instruction.", "invalid_output");
    }
    if (response.parsed_output == null) {
      throw new AIError("The model's reply didn't match the expected format.", "invalid_output");
    }
    return response.parsed_output as z.infer<S>;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if (err instanceof Anthropic.RateLimitError) throw new AIError("The AI is busy right now. Try again in a moment.", "rate_limited");
    if (err instanceof Anthropic.AuthenticationError) throw new ConfigError("ANTHROPIC_API_KEY (rejected by the API)");
    if (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message)) {
      throw new AIError(
        "The AI provider account is out of credits. Add credits in the Anthropic Console (Plans & Billing), then try again.",
        "unavailable",
      );
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Anthropic API error", err.status, err.message);
      throw new AIError("The AI service had a problem. Please try again.", "unavailable");
    }
    // Output that failed schema validation surfaces as a parse error from the SDK helper.
    console.error("AI output parse error", err);
    throw new AIError(`The model's reply didn't match the expected format: ${(err as Error).message}`, "invalid_output");
  }
}
