import { NextResponse } from "next/server";
import { HttpError, readJson, route } from "@/lib/api/http";
import { buildSignInMessage } from "@/lib/auth/message";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { verifyWalletSignature } from "@/lib/auth/signature";
import { consumeNonce, findActiveNonce, upsertUser } from "@/lib/db/auth";
import { getSessionSecret } from "@/lib/env";
import { SOLANA_CLUSTER } from "@/lib/solana/config";
import { verifyRequestSchema } from "@/lib/validation/auth";

export const POST = route(async (req: Request) => {
  const secret = getSessionSecret();
  const { wallet, nonce, signature } = verifyRequestSchema.parse(await readJson(req));

  const row = await findActiveNonce(wallet, nonce);
  if (!row) throw new HttpError(401, "Sign-in request expired. Please try again.");

  // Rebuild the exact message server-side; the client never supplies it.
  const message = buildSignInMessage({
    wallet,
    nonce,
    expiresAt: new Date(row.expires_at).toISOString(),
    cluster: SOLANA_CLUSTER,
  });
  if (!verifyWalletSignature(message, signature, wallet)) {
    throw new HttpError(401, "Signature does not match this wallet.");
  }
  if (!(await consumeNonce(row.id))) {
    throw new HttpError(401, "This sign-in request was already used.");
  }

  const user = await upsertUser(wallet);
  const token = await createSessionToken({ wallet, userId: user.id }, secret);
  const res = NextResponse.json({ wallet, userId: user.id });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
});
