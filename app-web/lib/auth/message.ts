export const NONCE_TTL_MS = 5 * 60 * 1000;

export interface SignInMessageInput {
  wallet: string;
  nonce: string;
  expiresAt: string; // ISO timestamp
  cluster: string;
}

/**
 * Deterministic Sign-in-with-Solana message. The server rebuilds it from the
 * stored nonce row, so the client cannot change what was signed.
 */
export function buildSignInMessage({ wallet, nonce, expiresAt, cluster }: SignInMessageInput): string {
  return [
    `Sign in to Solo Trade: nonce ${nonce}`,
    "",
    `Wallet: ${wallet}`,
    `Network: ${cluster}`,
    `Expires: ${expiresAt}`,
    "",
    "Signing is free. It does not send a transaction or move funds.",
  ].join("\n");
}
