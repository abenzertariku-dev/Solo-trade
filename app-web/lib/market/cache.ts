import "server-only";
import type { TokenSymbol } from "@/lib/agents/tokens";
import { db, DbError } from "@/lib/db/supabase";
import type { Timeframe } from "@/lib/validation/strategy";
import type { Candle } from "./types";

interface Row {
  ts: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

/** Cached candles in [from, to), paging past Supabase's 1000-row limit. */
export async function readCachedCandles(symbol: TokenSymbol, tf: Timeframe, from: number, to: number): Promise<Candle[]> {
  const out: Candle[] = [];
  const page = 1000;
  for (let offset = 0; ; offset += page) {
    const { data, error } = await db()
      .from("candles_cache")
      .select("ts,o,h,l,c,v")
      .eq("symbol", symbol)
      .eq("timeframe", tf)
      .gte("ts", new Date(from).toISOString())
      .lt("ts", new Date(to).toISOString())
      .order("ts", { ascending: true })
      .range(offset, offset + page - 1);
    if (error) throw new DbError("read candle cache", error);
    for (const r of data as Row[]) out.push({ t: Date.parse(r.ts), o: r.o, h: r.h, l: r.l, c: r.c, v: r.v });
    if ((data as Row[]).length < page) break;
  }
  return out;
}

export async function writeCachedCandles(symbol: TokenSymbol, tf: Timeframe, candles: Candle[]): Promise<void> {
  for (let i = 0; i < candles.length; i += 1000) {
    const rows = candles.slice(i, i + 1000).map((c) => ({
      symbol,
      timeframe: tf,
      ts: new Date(c.t).toISOString(),
      o: c.o,
      h: c.h,
      l: c.l,
      c: c.c,
      v: c.v,
    }));
    const { error } = await db().from("candles_cache").upsert(rows, { onConflict: "symbol,timeframe,ts" });
    if (error) throw new DbError("write candle cache", error);
  }
}
