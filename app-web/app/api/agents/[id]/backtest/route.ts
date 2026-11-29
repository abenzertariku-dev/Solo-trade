import { NextResponse } from "next/server";
import { z } from "zod";
import { loadOwnedAgent, type IdCtx } from "@/lib/api/agent-context";
import { HttpError, readJson, route } from "@/lib/api/http";
import { TOKEN_SYMBOLS } from "@/lib/agents/tokens";
import { getBacktest, insertBacktest, listBacktests } from "@/lib/db/backtests";
import { getVersion, latestApprovedVersion } from "@/lib/db/strategies";
import { runBacktest } from "@/lib/engine/backtest";
import { warmupBars } from "@/lib/engine/strategyRunner";
import { getCandles } from "@/lib/market/provider";
import { TF_MS } from "@/lib/market/types";
import { TIMEFRAMES } from "@/lib/validation/strategy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  token: z.enum(TOKEN_SYMBOLS),
  timeframe: z.enum(TIMEFRAMES).optional(),
  days: z.union([z.literal(30), z.literal(90), z.literal(365)]),
  initialBalance: z.number().min(100).max(10_000_000).default(10_000),
  feePct: z.number().min(0).max(2).default(0.1),
  slippagePct: z.number().min(0).max(2).default(0.05),
  version: z.number().int().positive().optional(),
});

export const GET = route(async (req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Backtest not found");
    const run = await getBacktest(agent.id, id);
    if (!run) throw new HttpError(404, "Backtest not found");
    return NextResponse.json({ run });
  }
  return NextResponse.json({ runs: await listBacktests(agent.id) });
});

/** Runs a backtest of an approved strategy version on real historical candles and saves it. */
export const POST = route(async (req: Request, ctx: IdCtx) => {
  const { agent } = await loadOwnedAgent(ctx);
  const body = bodySchema.parse(await readJson(req));
  const version = body.version ? await getVersion(agent.id, body.version) : await latestApprovedVersion(agent.id);
  if (!version || !version.approved) throw new HttpError(404, "Approve a strategy version in the Training Studio first.");
  if (!agent.allowedTokens.includes(body.token)) {
    throw new HttpError(400, `${body.token} is not in this agent's on-chain allowed tokens.`);
  }

  const strategy = { ...version.strategy, timeframe: body.timeframe ?? version.strategy.timeframe };
  const to = Date.now();
  const from = to - body.days * 86_400_000;
  const warmup = warmupBars(strategy);
  const { candles, source } = await getCandles(body.token, strategy.timeframe, from - warmup * TF_MS[strategy.timeframe], to);
  const startIndex = candles.findIndex((c) => c.t >= from);
  if (startIndex < 0 || candles.length - startIndex < 10) throw new HttpError(503, "Not enough historical data for this range yet.");

  const result = runBacktest(
    candles,
    strategy,
    { initialBalance: body.initialBalance, feePct: body.feePct, slippagePct: body.slippagePct },
    agent.limits,
    { startIndex },
  );
  const run = await insertBacktest(
    agent.id,
    version.version,
    {
      token: body.token,
      timeframe: strategy.timeframe,
      days: body.days,
      from: candles[startIndex].t,
      to: candles[candles.length - 1].t,
      initialBalance: body.initialBalance,
      feePct: body.feePct,
      slippagePct: body.slippagePct,
      source,
      bars: result.bars,
      riskBlocks: result.riskBlocks,
    },
    result,
  );
  return NextResponse.json({ run, events: result.events.slice(-50) }, { status: 201 });
});
