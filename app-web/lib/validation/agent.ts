import bs58 from "bs58";
import { z } from "zod";
import { AVATAR_IDS } from "@/lib/agents/avatars";
import { RISK_LEVELS } from "@/lib/agents/limits";

export const MAX_AGENT_NAME_BYTES = 32;

export const agentNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .refine((s) => new TextEncoder().encode(s).length <= MAX_AGENT_NAME_BYTES, "Name must be 32 bytes or less");

const agentIdSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
/** A Solana transaction signature: base58 that decodes to exactly 64 bytes. */
export const txSignatureSchema = z.string().refine((s) => {
  try {
    return bs58.decode(s).length === 64;
  } catch {
    return false;
  }
}, "Invalid transaction signature");
const signatureSchema = txSignatureSchema;

/**
 * Save an agent that is already registered on-chain. The server reads the name,
 * limits and tokens from the chain account itself; only off-chain fields come from here.
 */
export const createAgentSchema = z.object({
  agentIdOnchain: agentIdSchema,
  avatar: z.enum(AVATAR_IDS),
  riskLevel: z.enum(RISK_LEVELS as [string, ...string[]]),
  signature: signatureSchema.optional(),
});

/** Re-sync an agent from chain after the owner sent a transaction. */
export const syncAgentSchema = z.object({
  action: z.literal("sync"),
  signature: signatureSchema.optional(),
  kind: z.enum(["set_status", "emergency_stop", "update_limits"]).optional(),
});
