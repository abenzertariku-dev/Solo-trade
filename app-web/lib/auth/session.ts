import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "st_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface Session {
  wallet: string;
  userId: string;
}

export async function createSessionToken(session: Session, secret: Uint8Array): Promise<string> {
  return new SignJWT({ uid: session.userId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.wallet)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .setIssuer("solo-trade")
    .sign(secret);
}

/** Returns the session, or null if the token is missing, expired, or tampered with. */
export async function readSessionToken(
  token: string | undefined,
  secret: Uint8Array,
): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret, { issuer: "solo-trade", algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.uid !== "string") return null;
    return { wallet: payload.sub, userId: payload.uid };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};
