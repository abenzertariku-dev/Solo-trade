const PROGRAM_ERRORS: Record<string, string> = {
  Unauthorized: "Only the agent's owner wallet can do this.",
  InvalidLimit: "One of the limits is outside the allowed range.",
  NameTooLong: "Agent name must be 1 to 32 bytes.",
  TooManyTokens: "Pick between 1 and 5 tokens.",
  StaleStrategyVersion: "A newer strategy version is already on-chain.",
  InvalidStatusTransition: "That status change isn't allowed right now.",
  AgentStopped: "This agent is stopped on-chain.",
  EvaluationNotMet: "The evaluation doesn't meet the on-chain thresholds.",
  NoStrategy: "Approve a strategy first.",
};

/** Turns wallet, RPC and Anchor errors into one short sentence for the UI. */
export function friendlyTxError(err: unknown): string {
  const e = err as { error?: { errorCode?: { code?: string } }; message?: string; name?: string };
  const code = e?.error?.errorCode?.code;
  if (code && PROGRAM_ERRORS[code]) return PROGRAM_ERRORS[code];

  const msg = String(e?.message ?? err);
  if (/user rejected|rejected the request|declined/i.test(msg) || e?.name === "WalletSignTransactionError")
    return "Transaction was rejected in the wallet.";
  if (/no record of a prior credit|insufficient (funds|lamports)/i.test(msg))
    return "Not enough devnet SOL to pay for this transaction. Use the faucet on the Wallet page.";
  if (/blockhash not found|block height exceeded|expired/i.test(msg))
    return "The transaction expired before it confirmed. Please try again.";
  if (/already in use/i.test(msg)) return "This agent account already exists.";
  for (const [name, text] of Object.entries(PROGRAM_ERRORS)) if (msg.includes(name)) return text;
  return "Transaction failed. Check that your wallet is on devnet and try again.";
}
