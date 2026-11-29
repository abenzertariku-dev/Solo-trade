import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { HttpError, readJson, route } from "@/lib/api/http";
import { requireSession } from "@/lib/auth/server";
import { findAgentByAddress, insertAgent, listAgents, recordOnchainEvent } from "@/lib/db/agents";
import { agentPda } from "@/lib/solana/program";
import { confirmedSlotForAccount, fetchChainAgentWithRetry } from "@/lib/solana/server";
import { createAgentSchema } from "@/lib/validation/agent";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const session = await requireSession();
  return NextResponse.json({ agents: await listAgents(session.userId) });
});

/**
 * Saves an agent that the signed-in wallet already registered on-chain.
 * The PDA is derived from the session wallet, so a user can only save their own agents,
 * and name/limits/tokens/status are read from the chain account. Idempotent on retry.
 */
export const POST = route(async (req: Request) => {
  const session = await requireSession();
  const body = createAgentSchema.parse(await readJson(req));

  const address = agentPda(new PublicKey(session.wallet), body.agentIdOnchain);
  const existing = await findAgentByAddress(session.userId, address.toBase58());
  if (existing) return NextResponse.json({ agent: existing });

  const chain = await fetchChainAgentWithRetry(address);
  if (!chain) throw new HttpError(404, "Agent account not found on-chain yet. Wait a few seconds and retry.");
  if (chain.owner !== session.wallet) throw new HttpError(403, "This agent is owned by a different wallet.");

  const agent = await insertAgent(session.userId, chain, { avatar: body.avatar, riskLevel: body.riskLevel });
  if (body.signature) {
    // Only log the registration tx if it really touched this agent account.
    const slot = await confirmedSlotForAccount(body.signature, chain.address);
    if (slot !== null) await recordOnchainEvent(agent.id, "register_agent", body.signature, slot);
  }
  return NextResponse.json({ agent }, { status: 201 });
});
