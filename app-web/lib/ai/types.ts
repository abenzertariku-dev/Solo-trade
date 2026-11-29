import type { z } from "zod";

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

export interface AIStatus {
  configured: boolean;
  provider: string;
  model: string | null;
  reason?: string;
}
