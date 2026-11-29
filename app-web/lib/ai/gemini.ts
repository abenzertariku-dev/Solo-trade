import "server-only";
import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ConfigError } from "@/lib/env";
import { AIError, type GenerateJSONArgs } from "./types";

/**
 * Chosen from the models this key lists. In the live parsing tests, 3.5 Flash-Lite answered in about 1-2s
 * and 3.6 Flash in 12-31s, with the same results. Flash-Lite is the default for a responsive chat, and
 * 3.6 Flash is the fallback when the default is overloaded or rate-limited.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3.6-flash";

let client: GoogleGenAI | null = null;
function geminiClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

/** JSON Schema keywords Gemini's responseJsonSchema accepts. */
const ALLOWED = new Set([
  "type", "format", "title", "description", "enum", "items", "prefixItems", "minItems", "maxItems",
  "minimum", "maximum", "anyOf", "oneOf", "properties", "additionalProperties", "required",
]);

/** Converts zod's JSON Schema into Gemini's supported subset (const -> enum, drop unsupported keys). */
export function toGeminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toGeminiSchema);
  if (!node || typeof node !== "object") return node;
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if ("const" in src) {
    out.enum = [src.const];
    if (src.type === undefined) out.type = typeof src.const === "number" ? "number" : typeof src.const === "boolean" ? "boolean" : "string";
  }
  for (const [k, v] of Object.entries(src)) {
    if (!ALLOWED.has(k)) continue;
    if (k === "properties") {
      out.properties = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([pk, pv]) => [pk, toGeminiSchema(pv)]));
    } else if (k === "additionalProperties") {
      if (typeof v === "object") out.additionalProperties = toGeminiSchema(v);
    } else out[k] = toGeminiSchema(v);
  }
  return out;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const retryable = (e: unknown) =>
  (e instanceof ApiError && (e.status === 429 || e.status === 500 || e.status === 503)) ||
  (e instanceof TypeError && /fetch failed/i.test(e.message));

async function callOnce<S extends z.ZodType>(model: string, args: GenerateJSONArgs<S>, schema: unknown) {
  const response = await geminiClient().models.generateContent({
    model,
    contents: args.messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    config: {
      systemInstruction: args.system,
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      maxOutputTokens: args.maxTokens ?? 8000,
      temperature: 0.2,
      abortSignal: AbortSignal.timeout(60_000),
    },
  });
  const finish = response.candidates?.[0]?.finishReason;
  if (finish === "SAFETY" || finish === "PROHIBITED_CONTENT" || response.promptFeedback?.blockReason) {
    throw new AIError("The model declined this request.", "refusal");
  }
  if (finish === "MAX_TOKENS") throw new AIError("The response was too long. Try a shorter instruction.", "invalid_output");
  return response.text ?? "";
}

/**
 * Gemini structured JSON output + zod validation. Retries briefly on rate limits / overload,
 * then tries the fallback model once before giving up with a friendly message.
 */
export async function geminiGenerateJSON<S extends z.ZodType>(model: string, args: GenerateJSONArgs<S>): Promise<z.infer<S>> {
  const schema = toGeminiSchema(z.toJSONSchema(args.schema, { target: "draft-2020-12", unrepresentable: "any" }));
  const fallback = process.env.GEMINI_FALLBACK_MODEL || DEFAULT_GEMINI_FALLBACK_MODEL;
  const attempts: { model: string; wait: number }[] = [
    { model, wait: 0 },
    { model, wait: 1500 },
    ...(fallback && fallback !== model ? [{ model: fallback, wait: 500 }, { model: fallback, wait: 2500 }] : []),
  ];

  let lastErr: unknown;
  for (const a of attempts) {
    if (a.wait) await sleep(a.wait);
    try {
      const text = await callOnce(a.model, args, schema);
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new AIError("The model's reply wasn't valid JSON.", "invalid_output");
      }
      const parsed = args.schema.safeParse(json);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new AIError(`${issue.path.join(".") || "reply"}: ${issue.message}`, "invalid_output");
      }
      return parsed.data;
    } catch (err) {
      lastErr = err;
      if (err instanceof AIError) throw err;
      if (err instanceof ApiError && (err.status === 400 || err.status === 403) && /api key/i.test(err.message)) {
        throw new ConfigError("GEMINI_API_KEY (rejected by the API)");
      }
      if (err instanceof ApiError && err.status === 404) {
        throw new ConfigError(`GEMINI_MODEL (model "${a.model}" is not available to this key)`);
      }
      if (!retryable(err)) break;
      console.warn(`Gemini ${a.model} busy (${err instanceof ApiError ? err.status : "network"}), retrying`);
    }
  }
  if (lastErr instanceof ApiError && lastErr.status === 429) {
    throw new AIError("The free AI tier hit its rate limit. Wait about a minute and try again.", "rate_limited");
  }
  if (retryable(lastErr)) throw new AIError("The AI is very busy right now. Please try again in a few seconds.", "rate_limited");
  console.error("Gemini error", lastErr);
  throw new AIError("The AI service had a problem. Please try again.", "unavailable");
}
