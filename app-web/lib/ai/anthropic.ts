import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { ConfigError } from "@/lib/env";
import { AIError, type GenerateJSONArgs } from "./types";

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

let client: Anthropic | null = null;
function anthropicClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 90_000 });
  return client;
}

/** Anthropic structured outputs (zod), with the server-side refusal fallback enabled. */
export async function anthropicGenerateJSON<S extends z.ZodType>(model: string, args: GenerateJSONArgs<S>): Promise<z.infer<S>> {
  try {
    const response = await anthropicClient().beta.messages.parse({
      model,
      max_tokens: args.maxTokens ?? 8000,
      system: [{ type: "text", text: args.system, cache_control: { type: "ephemeral" } }],
      messages: args.messages,
      output_config: {
        effort: (process.env.ANTHROPIC_EFFORT as "low" | "medium" | "high" | undefined) || "low",
        format: betaZodOutputFormat(args.schema),
      },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (response.stop_reason === "refusal") throw new AIError("The model declined this request.", "refusal");
    if (response.stop_reason === "max_tokens") throw new AIError("The response was too long. Try a shorter instruction.", "invalid_output");
    if (response.parsed_output == null) throw new AIError("The model's reply didn't match the expected format.", "invalid_output");
    return response.parsed_output as z.infer<S>;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if (err instanceof Anthropic.RateLimitError) throw new AIError("The AI is busy right now. Try again in a moment.", "rate_limited");
    if (err instanceof Anthropic.AuthenticationError) throw new ConfigError("ANTHROPIC_API_KEY (rejected by the API)");
    if (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message)) {
      throw new AIError("The AI provider account is out of credits. Add credits in the Anthropic Console (Plans & Billing), then try again.", "unavailable");
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Anthropic API error", err.status, err.message);
      throw new AIError("The AI service had a problem. Please try again.", "unavailable");
    }
    console.error("AI output parse error", err);
    throw new AIError(`The model's reply didn't match the expected format: ${(err as Error).message}`, "invalid_output");
  }
}
