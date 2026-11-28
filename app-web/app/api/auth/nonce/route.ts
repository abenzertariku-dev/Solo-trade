import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api/http";
import { buildSignInMessage, NONCE_TTL_MS } from "@/lib/auth/message";
import { insertNonce } from "@/lib/db/auth";
import { getSessionSecret } from "@/lib/env";
import { SOLANA_CLUSTER } from "@/lib/solana/config";
import { nonceRequestSchema } from "@/lib/validation/auth";

export const POST = route(async (req: Request) => {
  getSessionSecret(); // fail fast with a clear 503 if auth isn't configured
  const { wallet } = nonceRequestSchema.parse(await readJson(req));
  const nonce = randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + NONCE_TTL_MS);
  await insertNonce(wallet, nonce, expiresAt);

  const message = buildSignInMessage({
    wallet,
    nonce,
    expiresAt: expiresAt.toISOString(),
    cluster: SOLANA_CLUSTER,
  });
  return NextResponse.json({ nonce, message, expiresAt: expiresAt.toISOString() });
});
