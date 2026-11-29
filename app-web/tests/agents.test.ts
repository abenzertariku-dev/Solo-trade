import { describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import { BN } from "@anchor-lang/core";
import { bpsToPct, inferRiskLevel, isValidLimits, pctToBps, RISK_PRESETS } from "@/lib/agents/limits";
import { mintForSymbol, symbolForMint } from "@/lib/agents/tokens";
import { EMPTY_STRATEGY_HASH, type Agent, type ChainAgent } from "@/lib/agents/types";
import { verifyAgentAgainstChain } from "@/lib/agents/verify";
import { agentPda, decodeStatus, newAgentId, PROGRAM_ID } from "@/lib/solana/program";
import { friendlyTxError } from "@/lib/solana/errors";
import { agentNameSchema, createAgentSchema } from "@/lib/validation/agent";

describe("limits", () => {
  it("converts pct <-> bps", () => {
    expect(pctToBps(2.5)).toBe(250);
    expect(pctToBps(0.5)).toBe(50);
    expect(bpsToPct(1000)).toBe(10);
  });

  it("presets are within on-chain ranges", () => {
    for (const p of Object.values(RISK_PRESETS)) expect(isValidLimits(p.limits)).toBe(true);
  });

  it("rejects out-of-range limits", () => {
    expect(isValidLimits({ maxTradeBps: 2501, maxDailyLossBps: 500, maxOpenPositions: 1 })).toBe(false);
    expect(isValidLimits({ maxTradeBps: 100, maxDailyLossBps: 0, maxOpenPositions: 1 })).toBe(false);
    expect(isValidLimits({ maxTradeBps: 100, maxDailyLossBps: 500, maxOpenPositions: 6 })).toBe(false);
    expect(isValidLimits({ maxTradeBps: 1.5, maxDailyLossBps: 500, maxOpenPositions: 1 })).toBe(false);
  });

  it("infers a risk level from limits", () => {
    expect(inferRiskLevel(RISK_PRESETS.conservative.limits)).toBe("conservative");
    expect(inferRiskLevel(RISK_PRESETS.balanced.limits)).toBe("balanced");
    expect(inferRiskLevel(RISK_PRESETS.aggressive.limits)).toBe("aggressive");
  });
});

describe("tokens", () => {
  it("round-trips symbol <-> mint", () => {
    expect(symbolForMint(mintForSymbol("SOL"))).toBe("SOL");
    expect(symbolForMint(mintForSymbol("JUP"))).toBe("JUP");
  });

  it("every mint is a valid public key", () => {
    for (const s of ["SOL", "JUP", "BONK", "JTO", "PYTH", "RAY"] as const) {
      expect(() => new PublicKey(mintForSymbol(s))).not.toThrow();
    }
  });
});

describe("agent name validation (on-chain max 32 bytes)", () => {
  it("accepts 32 ASCII bytes and trims", () => {
    expect(agentNameSchema.parse("  SOL Hunter  ")).toBe("SOL Hunter");
    expect(agentNameSchema.safeParse("x".repeat(32)).success).toBe(true);
  });

  it("rejects 33 bytes, empty, and multi-byte overflow", () => {
    expect(agentNameSchema.safeParse("x".repeat(33)).success).toBe(false);
    expect(agentNameSchema.safeParse("   ").success).toBe(false);
    expect(agentNameSchema.safeParse("é".repeat(17)).success).toBe(false); // 34 bytes
  });

  it("create body only accepts known avatars and risk levels", () => {
    expect(createAgentSchema.safeParse({ agentIdOnchain: 5, avatar: "orbit", riskLevel: "balanced" }).success).toBe(true);
    expect(createAgentSchema.safeParse({ agentIdOnchain: 5, avatar: "evil", riskLevel: "balanced" }).success).toBe(false);
    expect(createAgentSchema.safeParse({ agentIdOnchain: -1, avatar: "orbit", riskLevel: "balanced" }).success).toBe(false);
  });
});

describe("program helpers", () => {
  it("derives agent PDAs matching seeds [agent, owner, id_le_u64]", () => {
    const owner = Keypair.generate().publicKey;
    const [expected] = PublicKey.findProgramAddressSync(
      [Buffer.from("agent"), owner.toBuffer(), new BN(42).toArrayLike(Buffer, "le", 8)],
      PROGRAM_ID,
    );
    expect(agentPda(owner, 42).equals(expected)).toBe(true);
    expect(agentPda(owner, 43).equals(expected)).toBe(false);
  });

  it("decodes Anchor enum statuses", () => {
    expect(decodeStatus({ paused: {} })).toBe("paused");
    expect(() => decodeStatus({ bogus: {} })).toThrow();
  });

  it("generates safe-integer agent ids", () => {
    for (let i = 0; i < 50; i++) {
      const id = newAgentId();
      expect(Number.isSafeInteger(id)).toBe(true);
      expect(id).toBeGreaterThan(0);
      expect(id).toBeLessThan(2 ** 48);
    }
  });
});

describe("verifyAgentAgainstChain", () => {
  const owner = Keypair.generate().publicKey.toBase58();
  const agent: Agent = {
    id: "a",
    name: "SOL Hunter",
    avatar: "orbit",
    onchainAddress: "addr",
    agentIdOnchain: 1,
    status: "training",
    riskLevel: "balanced",
    limits: { maxTradeBps: 500, maxDailyLossBps: 500, maxOpenPositions: 2 },
    allowedTokens: ["SOL"],
    createdAt: "",
    updatedAt: "",
  };
  const chain: ChainAgent = {
    address: "addr",
    owner,
    agentId: 1,
    name: "SOL Hunter",
    status: "training",
    limits: { ...agent.limits },
    allowedTokens: [mintForSymbol("SOL")],
    strategyHash: EMPTY_STRATEGY_HASH,
    strategyVersion: 0,
    evalTrades: 0,
    evalReturnBps: 0,
    evalMaxDrawdownBps: 0,
    evalProfitFactorX100: 0,
    createdAt: 0,
    updatedAt: 0,
  };

  it("passes when app and chain agree and no strategy exists", () => {
    const r = verifyAgentAgainstChain(agent, chain, owner, null);
    expect(r.ok).toBe(true);
    expect(r.checks.find((c) => c.label === "Strategy fingerprint")?.detail).toMatch(/No strategy/);
  });

  it("passes when the approved strategy hash matches on-chain", () => {
    const hash = "ab".repeat(32);
    const r = verifyAgentAgainstChain(agent, { ...chain, strategyHash: hash, strategyVersion: 2 }, owner, hash);
    expect(r.ok).toBe(true);
    expect(r.checks.at(-1)?.detail).toMatch(/matches on-chain fingerprint/);
  });

  it("flags a status, limit, owner or hash mismatch", () => {
    expect(verifyAgentAgainstChain(agent, { ...chain, status: "paused" }, owner, null).ok).toBe(false);
    expect(verifyAgentAgainstChain(agent, { ...chain, limits: { ...chain.limits, maxTradeBps: 600 } }, owner, null).ok).toBe(false);
    expect(verifyAgentAgainstChain(agent, chain, Keypair.generate().publicKey.toBase58(), null).ok).toBe(false);
    expect(verifyAgentAgainstChain(agent, { ...chain, strategyHash: "cd".repeat(32) }, owner, "ab".repeat(32)).ok).toBe(false);
  });

  it("fails when the account is missing", () => {
    expect(verifyAgentAgainstChain(agent, null, owner, null).ok).toBe(false);
  });
});

describe("friendlyTxError", () => {
  it("maps Anchor program errors", () => {
    expect(friendlyTxError({ error: { errorCode: { code: "AgentStopped" } } })).toMatch(/stopped/);
  });

  it("maps wallet rejection and missing SOL", () => {
    expect(friendlyTxError(new Error("User rejected the request."))).toMatch(/rejected/);
    expect(friendlyTxError(new Error("Attempt to debit an account but found no record of a prior credit."))).toMatch(/devnet SOL/);
  });
});

describe("txSignatureSchema", () => {
  it("accepts 64-byte base58 signatures and rejects others", async () => {
    const { txSignatureSchema } = await import("@/lib/validation/agent");
    const bs58 = (await import("bs58")).default;
    expect(txSignatureSchema.safeParse(bs58.encode(new Uint8Array(64).fill(7))).success).toBe(true);
    expect(txSignatureSchema.safeParse("1".repeat(88)).success).toBe(false);
    expect(txSignatureSchema.safeParse("not base58 0OIl").success).toBe(false);
  });
});
