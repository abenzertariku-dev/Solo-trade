import { z } from "zod";
import { isValidWalletAddress } from "@/lib/auth/signature";

export const walletSchema = z
  .string()
  .min(32)
  .max(44)
  .refine(isValidWalletAddress, "Not a valid Solana wallet address");

export const nonceRequestSchema = z.object({ wallet: walletSchema });

export const verifyRequestSchema = z.object({
  wallet: walletSchema,
  nonce: z.string().regex(/^[a-f0-9]{32}$/, "Invalid nonce"),
  signature: z.string().min(64).max(100),
});
