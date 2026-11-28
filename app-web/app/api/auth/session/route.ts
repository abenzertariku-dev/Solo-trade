import { NextResponse } from "next/server";
import { route } from "@/lib/api/http";
import { getSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const session = await getSession();
  return NextResponse.json({ session });
});
