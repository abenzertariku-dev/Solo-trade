import { AnchorProvider, BN, Program } from "@anchor-lang/core";
import { Connection, PublicKey } from "@solana/web3.js";
import idl from "./idl/solo_trade.json";
import type { SoloTrade } from "./idl/solo_trade";
import type { AgentStatus, ChainAgent } from "@/lib/agents/types";

export type SoloTradeProgram = Program<SoloTrade>;
/** Wallet interface AnchorProvider needs (publicKey + signTransaction + signAllTransactions). */
export type SignerWallet = ConstructorParameters<typeof AnchorProvider>[1];

/** NEXT_PUBLIC_PROGRAM_ID overrides the IDL address (e.g. after a redeploy to a new ID). */
export const PROGRAM_ID = new PublicKey(process.env.NEXT_PUBLIC_PROGRAM_ID || idl.address);
const IDL = { ...idl, address: PROGRAM_ID.toBase58() } as SoloTrade;
const AGENT_SEED = Buffer.from("agent");

export function agentPda(owner: PublicKey, agentId: number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [AGENT_SEED, owner.toBuffer(), new BN(agentId).toArrayLike(Buffer, "le", 8)],
    PROGRAM_ID,
  )[0];
}

/** Program client that can sign with a connected wallet. */
export function programWithWallet(connection: Connection, wallet: SignerWallet): SoloTradeProgram {
  const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
  return new Program<SoloTrade>(IDL, provider);
}

/** Read-only program client (server or client). */
export function readonlyProgram(connection: Connection): SoloTradeProgram {
  return new Program<SoloTrade>(IDL, { connection });
}

/** Anchor enums decode as `{ training: {} }`. */
export function decodeStatus(raw: object): AgentStatus {
  const key = Object.keys(raw)[0];
  if (key === "training" || key === "eligible" || key === "paused" || key === "stopped") return key;
  throw new Error(`Unknown agent status: ${key}`);
}

type RawAgent = Awaited<ReturnType<SoloTradeProgram["account"]["agent"]["fetch"]>>;

export function normalizeAgent(address: PublicKey, a: RawAgent): ChainAgent {
  return {
    address: address.toBase58(),
    owner: a.owner.toBase58(),
    agentId: a.agentId.toNumber(),
    name: a.name,
    status: decodeStatus(a.status),
    limits: {
      maxTradeBps: a.maxTradeBps,
      maxDailyLossBps: a.maxDailyLossBps,
      maxOpenPositions: a.maxOpenPositions,
    },
    allowedTokens: a.allowedTokens.map((t) => t.toBase58()),
    strategyHash: Buffer.from(a.strategyHash).toString("hex"),
    strategyVersion: a.strategyVersion,
    evalTrades: a.evalTrades,
    evalReturnBps: a.evalReturnBps,
    evalMaxDrawdownBps: a.evalMaxDrawdownBps,
    evalProfitFactorX100: a.evalProfitFactorX100,
    createdAt: a.createdAt.toNumber(),
    updatedAt: a.updatedAt.toNumber(),
  };
}

export async function fetchChainAgent(
  program: SoloTradeProgram,
  address: PublicKey,
): Promise<ChainAgent | null> {
  const raw = await program.account.agent.fetchNullable(address);
  return raw ? normalizeAgent(address, raw) : null;
}

/** All agent accounts owned by `owner` (owner is the first field after the 8-byte discriminator). */
export async function fetchAgentsByOwner(program: SoloTradeProgram, owner: PublicKey): Promise<ChainAgent[]> {
  const rows = await program.account.agent.all([{ memcmp: { offset: 8, bytes: owner.toBase58() } }]);
  return rows.map((r) => normalizeAgent(r.publicKey, r.account));
}

/** Random agent id that fits in a JS safe integer (48 bits) and in on-chain u64. */
export function newAgentId(): number {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return bytes.reduce((acc, b) => acc * 256 + b, 0) || 1;
}
