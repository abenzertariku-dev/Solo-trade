import { strategySchema, type Strategy } from "@/lib/validation/strategy";

/** Validates a candidate strategy; returns a short message for the first problem, or null. */
export function strategyError(s: Strategy): string | null {
  const r = strategySchema.safeParse(s);
  if (r.success) return null;
  const issue = r.error.issues[0];
  const path = issue.path.filter((p) => typeof p === "string").join(" ");
  return `${path ? path + ": " : ""}${issue.message}`;
}
