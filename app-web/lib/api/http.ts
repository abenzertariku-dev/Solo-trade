import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ConfigError } from "@/lib/env";
import { UnauthorizedError } from "@/lib/auth/server";
import { AIError } from "@/lib/ai/provider";
import { MarketDataError } from "@/lib/market/provider";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function jsonError(status: number, error: string, details?: unknown): NextResponse {
  return NextResponse.json({ error, ...(details ? { details } : {}) }, { status });
}

/** Wraps a route handler and maps known errors to clean JSON responses. */
export function route<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof HttpError) return jsonError(err.status, err.message);
      if (err instanceof UnauthorizedError) return jsonError(401, err.message);
      if (err instanceof ZodError) return jsonError(400, "Invalid request", err.issues);
      if (err instanceof ConfigError) return jsonError(503, err.message);
      if (err instanceof MarketDataError) return jsonError(503, err.message);
      if (err instanceof AIError) return jsonError(err.kind === "refusal" ? 422 : 503, err.message);
      console.error(err);
      return jsonError(500, "Something went wrong. Please try again.");
    }
  };
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
}
