import type { Agent, ChainAgent } from "./types";
import { EMPTY_STRATEGY_HASH } from "./types";
import { symbolForMint } from "./tokens";

export interface VerifyCheck {
  label: string;
  ok: boolean;
  detail: string;
}

export interface VerifyResult {
  ok: boolean;
  checks: VerifyCheck[];
}

/**
 * Compares the app's database record with the on-chain account.
 * `expectedStrategyHash` is the latest approved strategy hash stored off-chain (null if none).
 */
export function verifyAgentAgainstChain(
  agent: Agent,
  chain: ChainAgent | null,
  ownerWallet: string,
  expectedStrategyHash: string | null,
): VerifyResult {
  if (!chain) {
    return {
      ok: false,
      checks: [{ label: "Account exists", ok: false, detail: "No agent account found at this address" }],
    };
  }

  const chainTokens = chain.allowedTokens.map(symbolForMint).sort();
  const dbTokens = [...agent.allowedTokens].sort();
  const hasChainStrategy = chain.strategyHash !== EMPTY_STRATEGY_HASH;

  let strategyCheck: VerifyCheck;
  if (!expectedStrategyHash && !hasChainStrategy) {
    strategyCheck = { label: "Strategy fingerprint", ok: true, detail: "No strategy approved yet" };
  } else if (expectedStrategyHash && expectedStrategyHash.toLowerCase() === chain.strategyHash) {
    strategyCheck = {
      label: "Strategy fingerprint",
      ok: true,
      detail: `Strategy matches on-chain fingerprint (v${chain.strategyVersion})`,
    };
  } else {
    strategyCheck = {
      label: "Strategy fingerprint",
      ok: false,
      detail: "The approved strategy's hash does not match the on-chain hash",
    };
  }

  const checks: VerifyCheck[] = [
    {
      label: "Owner",
      ok: chain.owner === ownerWallet,
      detail: chain.owner === ownerWallet ? "Owned by your wallet" : "Owner differs from your wallet",
    },
    {
      label: "Status",
      ok: chain.status === agent.status,
      detail: chain.status === agent.status ? `On-chain status is ${chain.status}` : `Chain says ${chain.status}, app says ${agent.status}`,
    },
    {
      label: "Risk limits",
      ok:
        chain.limits.maxTradeBps === agent.limits.maxTradeBps &&
        chain.limits.maxDailyLossBps === agent.limits.maxDailyLossBps &&
        chain.limits.maxOpenPositions === agent.limits.maxOpenPositions,
      detail: "Max trade size, daily loss and open positions",
    },
    {
      label: "Allowed tokens",
      ok: chainTokens.join(",") === dbTokens.join(","),
      detail: chainTokens.join(", "),
    },
    strategyCheck,
  ];

  return { ok: checks.every((c) => c.ok), checks };
}
