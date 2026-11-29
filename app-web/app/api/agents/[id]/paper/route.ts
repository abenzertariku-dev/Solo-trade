import { NextResponse } from "next/server";
import { z } from "zod";
import { loadOwnedAgent, type IdCtx } from "@/lib/api/agent-context";
import { HttpError, readJson, route } from "@/lib/api/http";
import { TOKEN_SYMBOLS, type TokenSymbol } from "@/lib/agents/tokens";
import type { Agent } from "@/lib/agents/types";
import { createSession, getSession, listSessions, listSessionTrades, saveSnapshot, type PaperSession } from "@/lib/db/paper";
import { getVersion, latestApprovedVersion, type StrategyVersion } from "@/lib/db/strategies";
import { PAPER_PARAMS, simulatePaper } from "@/lib/engine/paper";
import { warmupBars } from "@/lib/engine/strategyRunner";
import { getCandles, getQuotes } from "@/lib/market/provider";
import { TF_MS } from "@/lib/market/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const REPLAY_DAYS = 7;

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("replay"),
    token: z.enum(TOKEN_SYMBOLS),
    version: z.number().int().positive().optional(),
    startBalance: z.number().min(100).max(10_000_000).default(10_000),
  }),
  z.object({
    action: z.literal("start"),
    token: z.enum(TOKEN_SYMBOLS),
    version: z.number().int().positive().optional(),
    startBalance: z.number().min(100).max(10_000_000).default(10_000),
  }),
  z.object({ action: z.enum(["tick", "stop"]), sessionId: z.uuid() }),
]);

async function approvedVersion(agentId: string, version?: number): Promise<StrategyVersion> {
  const v = version ? await getVersion(agentId, version) : await latestApprovedVersion(agentId);
  if (!v || !v.approved) throw new HttpError(404, "Approve a strategy version in the Training Studio first.");
  return v;
}

/** Recomputes a session from its start time with the deterministic engine (same as backtests). */
async function snapshot(agent: Agent, v: StrategyVersion, token: TokenSymbol, startedAt: number, startBalance: number) {
  const tf = v.strategy.timeframe;
  const warmup = warmupBars(v.strategy) + 1;
  const { candles, source } = await getCandles(token, tf, startedAt - warmup * TF_MS[tf], Date.now());
  const first = candles.findIndex((c) => c.t >= startedAt);
  const startIndex = first === -1 ? candles.length : first;
  const snap = simulatePaper(candles, startIndex, v.strategy, { initialBalance: startBalance, ...PAPER_PARAMS }, agent.limits);
  return { snap, source, candles: candles.slice(Math.max(0, startIndex - 1)) };
}

export const GET = route(async (req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Session not found");
    const session = await getSession(agent.id, id);
    if (!session) throw new HttpError(404, "Session not found");
    return NextResponse.json({ session, trades: await listSessionTrades(session.id) });
  }
  return NextResponse.json({ sessions: await listSessions(agent.id) });
});

export const POST = route(async (req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  if (agent.status === "stopped" || agent.status === "paused") {
    throw new HttpError(409, `This agent is ${agent.status} on-chain. Resume it to paper trade.`);
  }
  const body = bodySchema.parse(await readJson(req));

  if (body.action === "replay" || body.action === "start") {
    if (!agent.allowedTokens.includes(body.token)) throw new HttpError(400, `${body.token} is not in this agent's on-chain allowed tokens.`);
    const v = await approvedVersion(agent.id, body.version);
    const replay = body.action === "replay";
    const tfMs = TF_MS[v.strategy.timeframe];
    const startedAt = replay ? Date.now() - REPLAY_DAYS * 86_400_000 : Math.ceil(Date.now() / tfMs) * tfMs;
    const session = await createSession(
      agent.id,
      body.startBalance,
      { mode: replay ? "replay" : "live", token: body.token, strategyVersion: v.version, startedAt, open: [], tradeCount: 0 },
      replay ? "stopped" : "running",
    );
    if (!replay) return NextResponse.json({ session }, { status: 201 });
    const { snap, source } = await snapshot(agent, v, body.token, startedAt, body.startBalance);
    const saved = await saveSnapshot(session, snap, true);
    return NextResponse.json({ session: saved, snapshot: snap, source }, { status: 201 });
  }

  const session: PaperSession | null = await getSession(agent.id, body.sessionId);
  if (!session) throw new HttpError(404, "Session not found");
  if (session.meta.mode !== "live") throw new HttpError(400, "Replays are already finished.");
  if (session.status === "stopped") return NextResponse.json({ session });
  const v = await approvedVersion(agent.id, session.meta.strategyVersion);
  const { snap, source, candles } = await snapshot(agent, v, session.meta.token as TokenSymbol, session.meta.startedAt, session.startBalance);
  const quote = (await getQuotes().catch(() => null))?.quotes.find((q) => q.symbol === session.meta.token);
  const saved = await saveSnapshot(session, snap, body.action === "stop");
  return NextResponse.json({ session: saved, snapshot: snap, source, livePrice: quote?.price ?? null, candles });
});
