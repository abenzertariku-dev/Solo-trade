import "server-only";
import { cookies } from "next/headers";
import { getSessionSecret } from "@/lib/env";
import { readSessionToken, SESSION_COOKIE, type Session } from "./session";

export class UnauthorizedError extends Error {
  constructor() {
    super("Not signed in");
    this.name = "UnauthorizedError";
  }
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE)?.value, getSessionSecret());
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError();
  return session;
}
