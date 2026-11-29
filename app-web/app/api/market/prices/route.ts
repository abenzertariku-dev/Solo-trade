import { NextResponse } from "next/server";
import { route } from "@/lib/api/http";
import { getQuotes } from "@/lib/market/provider";

export const dynamic = "force-dynamic";

/** Live prices for the supported Solana tokens (cached ~60s per server instance). */
export const GET = route(async () => NextResponse.json(await getQuotes()));
