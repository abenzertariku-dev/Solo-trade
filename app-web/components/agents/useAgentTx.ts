"use client";

import { useCallback, useMemo } from "react";
import { BN } from "@anchor-lang/core";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { PublicKey, Transaction } from "@solana/web3.js";
import type { AgentLimits } from "@/lib/agents/limits";
import { mintForSymbol, type TokenSymbol } from "@/lib/agents/tokens";
import { agentPda, programWithWallet } from "@/lib/solana/program";
import { hexToBytes } from "@/lib/strategy/hash";

const STOP_BATCH = 8;

/** Builds and sends solo_trade transactions with the connected wallet. Each call returns the signature. */
export function useAgentTx() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  const program = useMemo(() => (wallet ? programWithWallet(connection, wallet) : null), [connection, wallet]);

  const requireProgram = useCallback(() => {
    if (!program || !wallet) throw new Error("Connect your wallet first.");
    return { program, owner: wallet.publicKey };
  }, [program, wallet]);

  const registerAgent = useCallback(
    async (agentId: number, name: string, limits: AgentLimits, tokens: TokenSymbol[]) => {
      const { program: p, owner } = requireProgram();
      return p.methods
        .registerAgent(
          new BN(agentId),
          name,
          limits.maxTradeBps,
          limits.maxDailyLossBps,
          limits.maxOpenPositions,
          tokens.map((t) => new PublicKey(mintForSymbol(t))),
        )
        .accountsPartial({ agent: agentPda(owner, agentId), owner })
        .rpc();
    },
    [requireProgram],
  );

  const setPaused = useCallback(
    async (agentAddress: string, paused: boolean) => {
      const { program: p, owner } = requireProgram();
      return p.methods
        .setStatus(paused ? { paused: {} } : { training: {} })
        .accountsPartial({ agent: new PublicKey(agentAddress), owner })
        .rpc();
    },
    [requireProgram],
  );

  /**
   * Batches emergency_stop instructions, STOP_BATCH per transaction to stay under the size limit.
   * Returns one signature per batch, in the same order as the batches of `agentAddresses`.
   */
  const emergencyStop = useCallback(
    async (agentAddresses: string[]): Promise<{ signature: string; agents: string[] }[]> => {
      const { program: p, owner } = requireProgram();
      const results: { signature: string; agents: string[] }[] = [];
      for (let i = 0; i < agentAddresses.length; i += STOP_BATCH) {
        const batch = agentAddresses.slice(i, i + STOP_BATCH);
        const ixs = await Promise.all(
          batch.map((a) => p.methods.emergencyStop().accountsPartial({ agent: new PublicKey(a), owner }).instruction()),
        );
        const signature = await p.provider.sendAndConfirm!(new Transaction().add(...ixs));
        results.push({ signature, agents: batch });
      }
      return results;
    },
    [requireProgram],
  );

  /** Writes the strategy's SHA-256 fingerprint + version on-chain. */
  const updateStrategy = useCallback(
    async (agentAddress: string, hashHex: string, version: number) => {
      const { program: p, owner } = requireProgram();
      return p.methods
        .updateStrategy(hexToBytes(hashHex), version)
        .accountsPartial({ agent: new PublicKey(agentAddress), owner })
        .rpc();
    },
    [requireProgram],
  );

  const updateLimits = useCallback(
    async (agentAddress: string, limits: AgentLimits, tokens: TokenSymbol[]) => {
      const { program: p, owner } = requireProgram();
      return p.methods
        .updateLimits(
          limits.maxTradeBps,
          limits.maxDailyLossBps,
          limits.maxOpenPositions,
          tokens.map((t) => new PublicKey(mintForSymbol(t))),
        )
        .accountsPartial({ agent: new PublicKey(agentAddress), owner })
        .rpc();
    },
    [requireProgram],
  );

  /** Self-reported evaluation; the program re-checks the thresholds and sets Eligible. */
  const submitEvaluation = useCallback(
    async (agentAddress: string, m: { trades: number; returnBps: number; maxDrawdownBps: number; profitFactorX100: number }) => {
      const { program: p, owner } = requireProgram();
      return p.methods
        .submitEvaluation(m.trades, m.returnBps, m.maxDrawdownBps, m.profitFactorX100)
        .accountsPartial({ agent: new PublicKey(agentAddress), owner })
        .rpc();
    },
    [requireProgram],
  );

  return {
    ready: Boolean(program),
    submitEvaluation,
    owner: wallet?.publicKey ?? null,
    program,
    registerAgent,
    setPaused,
    emergencyStop,
    updateStrategy,
    updateLimits,
  };
}
