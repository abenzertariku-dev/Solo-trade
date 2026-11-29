import "server-only";
import { Connection, PublicKey } from "@solana/web3.js";
import { SOLANA_RPC_URL } from "./config";
import { fetchChainAgent, readonlyProgram, type SoloTradeProgram } from "./program";
import type { ChainAgent } from "@/lib/agents/types";

let program: SoloTradeProgram | null = null;

export function serverConnection(): Connection {
  return serverProgram().provider.connection;
}

export function serverProgram(): SoloTradeProgram {
  if (!program) program = readonlyProgram(new Connection(SOLANA_RPC_URL, "confirmed"));
  return program;
}

/** Fetches an agent account, retrying briefly because RPC nodes can lag right after confirmation. */
export async function fetchChainAgentWithRetry(address: PublicKey, attempts = 5): Promise<ChainAgent | null> {
  for (let i = 0; i < attempts; i++) {
    const agent = await fetchChainAgent(serverProgram(), address);
    if (agent) return agent;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return null;
}

/**
 * Returns the slot of a successful transaction that touched `account`, or null if the
 * signature is unknown, failed, malformed, or unrelated to that account.
 */
export async function confirmedSlotForAccount(
  signature: string,
  account: string,
  attempts = 4,
): Promise<number | null> {
  for (let i = 0; i < attempts; i++) {
    try {
      const tx = await serverConnection().getTransaction(signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });
      if (tx) {
        if (tx.meta?.err) return null;
        const keys = tx.transaction.message.getAccountKeys().staticAccountKeys.map((k) => k.toBase58());
        return keys.includes(account) ? tx.slot : null;
      }
    } catch {
      return null; // malformed signature
    }
    // RPC nodes can lag a moment behind confirmation.
    await new Promise((r) => setTimeout(r, 750));
  }
  return null;
}
