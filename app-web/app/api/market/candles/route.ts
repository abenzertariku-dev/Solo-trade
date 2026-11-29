import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/lib/api/http";
import { TOKEN_SYMBOLS } from "@/lib/agents/tokens";
import { getCandles } from "@/lib/market/provider";
import { TIMEFRAMES } from "@/lib/validation/strategy";

export const dynamic = "force-dynamic";

const query = z.object({
  symbol: z.enum(TOKEN_SYMBOLS),
  tf: z.enum(TIMEFRAMES).default("1h"),
  days: z.coerce.number().int().min(1).max(365).default(7),
});

/** Historical closed candles. */
export const GET = route(async (req: Request) => {
  const q = query.parse(Object.fromEntries(new URL(req.url).searchParams));
  const to = Date.now();
  const { candles, source } = await getCandles(q.symbol, q.tf, to - q.days * 86_400_000, to);
  return NextResponse.json({ symbol: q.symbol, tf: q.tf, candles, source });
});
