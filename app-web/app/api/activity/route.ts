import { NextResponse } from "next/server";
import { route } from "@/lib/api/http";
import { requireSession } from "@/lib/auth/server";
import { listEventsForUser } from "@/lib/db/agents";

export const dynamic = "force-dynamic";

/** Recent on-chain events across all of the user's agents. */
export const GET = route(async () => {
  const session = await requireSession();
  return NextResponse.json({ events: await listEventsForUser(session.userId) });
});
