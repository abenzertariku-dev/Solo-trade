import "server-only";
import type { z } from "zod";
import { ConfigError } from "@/lib/env";
import { anthropicGenerateJSON, DEFAULT_ANTHROPIC_MODEL } from "./anthropic";
import { DEFAULT_GEMINI_MODEL, geminiGenerateJSON } from "./gemini";
import type { AIStatus, GenerateJSONArgs } from "./types";

export { AIError, type ChatTurn, type GenerateJSONArgs } from "./types";

/** AI_PROVIDER=gemini | anthropic. Each needs its own API key; the model is overridable. */
export function aiStatus(): AIStatus {
  const provider = process.env.AI_PROVIDER || "gemini";
  if (provider === "gemini") {
    if (!process.env.GEMINI_API_KEY) return { configured: false, provider, model: null, reason: "GEMINI_API_KEY is not set" };
    return { configured: true, provider, model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL };
  }
  if (provider === "anthropic") {
    if (!process.env.ANTHROPIC_API_KEY) return { configured: false, provider, model: null, reason: "ANTHROPIC_API_KEY is not set" };
    return { configured: true, provider, model: process.env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL };
  }
  return { configured: false, provider, model: null, reason: `Unknown AI_PROVIDER "${provider}" (use gemini or anthropic)` };
}

/** Returns JSON matching `schema` from the configured provider, or throws AIError / ConfigError. */
export async function generateJSON<S extends z.ZodType>(args: GenerateJSONArgs<S>): Promise<z.infer<S>> {
  const status = aiStatus();
  if (!status.configured || !status.model) throw new ConfigError(status.reason ?? "AI provider");
  return status.provider === "gemini" ? geminiGenerateJSON(status.model, args) : anthropicGenerateJSON(status.model, args);
}
