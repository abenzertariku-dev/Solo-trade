import type { AgentLimits, RiskLevel } from "./limits";

export type AgentStatus = "training" | "eligible" | "paused" | "stopped";

export const AGENT_STATUSES: AgentStatus[] = ["training", "eligible", "paused", "stopped"];

/** Agent row as returned by the API. */
export interface Agent {
  id: string;
  name: string;
  avatar: string;
  onchainAddress: string;
  agentIdOnchain: number;
  status: AgentStatus;
  riskLevel: RiskLevel;
  limits: AgentLimits;
  allowedTokens: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OnchainEvent {
  id: string;
  agentId: string;
  agentName?: string;
  kind: string;
  signature: string;
  slot: number | null;
  createdAt: string;
}

/** Decoded on-chain Agent account, normalized to plain JS values. */
export interface ChainAgent {
  address: string;
  owner: string;
  agentId: number;
  name: string;
  status: AgentStatus;
  limits: AgentLimits;
  allowedTokens: string[]; // mints
  strategyHash: string; // hex, 64 chars; all zeros = none
  strategyVersion: number;
  evalTrades: number;
  evalReturnBps: number;
  evalMaxDrawdownBps: number;
  evalProfitFactorX100: number;
  createdAt: number; // unix seconds
  updatedAt: number;
}

export const EMPTY_STRATEGY_HASH = "0".repeat(64);
