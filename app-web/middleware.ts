import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, SESSION_COOKIE } from "@/lib/auth/session";

/** Redirects signed-out visitors from app pages back to the landing page. */
export async function middleware(req: NextRequest) {
  const secret = process.env.SESSION_SECRET;
  const session =
    secret && secret.length >= 32
      ? await readSessionToken(req.cookies.get(SESSION_COOKIE)?.value, new TextEncoder().encode(secret))
      : null;

  if (!session) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  matcher: ["/dashboard/:path*", "/agents/:path*", "/wallet/:path*", "/studio/:path*", "/markets/:path*"],
};
