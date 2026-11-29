import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { z } from "zod";
import { loadOwnedAgent, type IdCtx } from "@/lib/api/agent-context";
import { HttpError, readJson, route } from "@/lib/api/http";
import { recordOnchainEvent, updateAgentFromChain } from "@/lib/db/agents";
import { getVersion, insertPendingVersion, listApprovedVersions, markApproved } from "@/lib/db/strategies";
import { confirmedSlotForAccount, fetchChainAgentWithRetry } from "@/lib/solana/server";
import { clampStrategy } from "@/lib/strategy/clamp";
import { strategyHash } from "@/lib/strategy/hash";
import { approvalIssues, strategySchema } from "@/lib/validation/strategy";
import { txSignatureSchema } from "@/lib/validation/agent";

export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare"), strategy: strategySchema }),
  z.object({ action: z.literal("confirm"), version: z.number().int().positive(), signature: txSignatureSchema }),
]);

export const GET = route(async (_req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  return NextResponse.json({ versions: await listApprovedVersions(agent.id) });
});

/**
 * Two-phase approval:
 *  1. prepare: validate + clamp to on-chain limits, pick the next version, hash the canonical JSON.
 *  2. (client sends update_strategy(hash, version), signed by the owner)
 *  3. confirm: check the tx touched this agent and the chain now holds exactly this hash + version.
 */
export const POST = route(async (req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const body = bodySchema.parse(await readJson(req));
  const address = new PublicKey(agent.onchainAddress);

  if (body.action === "prepare") {
    const chain = await fetchChainAgentWithRetry(address, 2);
    if (!chain) throw new HttpError(404, "Agent account not found on-chain.");
    const { strategy: clamped, warnings } = clampStrategy(body.strategy, {
      limits: chain.limits,
      allowedTokens: agent.allowedTokens,
    });
    const issues = approvalIssues(clamped);
    if (issues.length) throw new HttpError(400, issues.join(" "));

    const approved = await listApprovedVersions(agent.id);
    const version = Math.max(chain.strategyVersion, approved[0]?.version ?? 0) + 1;
    const strategy = { ...clamped, version };
    const hash = await strategyHash(strategy);
    const pending = await insertPendingVersion(agent.id, version, strategy, hash);
    return NextResponse.json({ version: pending.version, hash, strategy, warnings });
  }

  const pending = await getVersion(agent.id, body.version);
  if (!pending) throw new HttpError(404, "No prepared strategy with that version. Approve again.");
  if (pending.approved) return NextResponse.json({ version: pending, agent });

  const slot = await confirmedSlotForAccount(body.signature, agent.onchainAddress);
  if (slot === null) throw new HttpError(409, "Transaction not confirmed for this agent yet. Retry in a few seconds.");
  const chain = await fetchChainAgentWithRetry(address, 3);
  if (!chain) throw new HttpError(404, "Agent account not found on-chain.");
  if (chain.strategyHash !== pending.hash || chain.strategyVersion !== pending.version) {
    throw new HttpError(409, "The on-chain fingerprint doesn't match this version yet. Retry in a few seconds.");
  }

  const version = await markApproved(pending.id, body.signature);
  await recordOnchainEvent(agent.id, "update_strategy", body.signature, slot);
  const updatedAgent = await updateAgentFromChain(agent.id, chain);
  return NextResponse.json({ version, agent: updatedAgent });
});
