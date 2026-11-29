import type { AvatarId } from "@/lib/agents/avatars";
import type { AgentLimits, RiskLevel } from "@/lib/agents/limits";
import type { TokenSymbol } from "@/lib/agents/tokens";

export interface AgentDraft {
  name: string;
  avatar: AvatarId;
  tokens: TokenSymbol[];
  riskLevel: RiskLevel;
  limits: AgentLimits;
}

export type DraftUpdate = (patch: Partial<AgentDraft>) => void;
