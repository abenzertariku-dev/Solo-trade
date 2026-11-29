import "server-only";
import { z } from "zod";
import { requireSession } from "@/lib/auth/server";
import { getAgent } from "@/lib/db/agents";
import { HttpError } from "./http";

export type IdCtx = { params: Promise<{ id: string }> };

/** Loads an agent the signed-in user owns, or throws 401/404. */
export async function loadOwnedAgent(ctx: IdCtx) {
  const session = await requireSession();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Agent not found");
  const agent = await getAgent(session.userId, id);
  if (!agent) throw new HttpError(404, "Agent not found");
  return { session, agent };
}
