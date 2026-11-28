/** Thrown when a required server env var is missing. API routes map it to HTTP 503. */
export class ConfigError extends Error {
  constructor(public readonly variable: string) {
    super(`Server is not configured: missing ${variable}. See .env.example.`);
    this.name = "ConfigError";
  }
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new ConfigError(name);
  return value;
}

export function getSessionSecret(): Uint8Array {
  const secret = requireEnv("SESSION_SECRET");
  if (secret.length < 32) throw new ConfigError("SESSION_SECRET (must be at least 32 characters)");
  return new TextEncoder().encode(secret);
}
