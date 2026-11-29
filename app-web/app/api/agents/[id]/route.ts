import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { z } from "zod";
import { HttpError, readJson, route } from "@/lib/api/http";
import { requireSession } from "@/lib/auth/server";
import { getAgent, listEventsForAgent, recordOnchainEvent, updateAgentFromChain } from "@/lib/db/agents";
import { confirmedSlotForAccount, fetchChainAgentWithRetry } from "@/lib/solana/server";
import { syncAgentSchema } from "@/lib/validation/agent";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function loadOwnedAgent(ctx: Ctx) {
  const session = await requireSession();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Agent not found");
  const agent = await getAgent(session.userId, id);
  if (!agent) throw new HttpError(404, "Agent not found");
  return { session, agent };
}

export const GET = route(async (_req: Request, ctx: Ctx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const events = await listEventsForAgent(agent.id);
  return NextResponse.json({ agent, events, latestStrategyHash: null });
});

/** Re-reads the chain account (the source of truth) after the owner sent a transaction. */
export const PATCH = route(async (req: Request, ctx: Ctx) => {
  const { session, agent } = await loadOwnedAgent(ctx);
  const body = syncAgentSchema.parse(await readJson(req));

  if (body.signature) {
    const slot = await confirmedSlotForAccount(body.signature, agent.onchainAddress);
    if (slot === null) {
      throw new HttpError(409, "Transaction not confirmed for this agent yet. Retry in a few seconds.");
    }
    await recordOnchainEvent(agent.id, body.kind ?? "sync", body.signature, slot);
  }

  const chain = await fetchChainAgentWithRetry(new PublicKey(agent.onchainAddress), 2);
  if (!chain) throw new HttpError(404, "Agent account not found on-chain.");
  if (chain.owner !== session.wallet) throw new HttpError(403, "This agent is owned by a different wallet.");

  const updated = await updateAgentFromChain(agent.id, chain);
  return NextResponse.json({ agent: updated });
});
