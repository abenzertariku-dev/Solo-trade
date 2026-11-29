"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api/client";
import type { ProposedChange } from "@/lib/ai/parseStrategy";
import type { Agent } from "@/lib/agents/types";
import type { StrategyVersion } from "@/lib/db/strategies";
import type { TrainingMessage } from "@/lib/db/training";
import { applyChange, type StrategyChange } from "@/lib/strategy/changes";
import { clampStrategy, defaultRisk, defaultStrategy } from "@/lib/strategy/clamp";
import { canonicalJson } from "@/lib/strategy/hash";
import { strategyError } from "@/lib/strategy/validate";
import { friendlyTxError } from "@/lib/solana/errors";
import { strategySchema, type Strategy } from "@/lib/validation/strategy";
import { useAgents } from "@/components/agents/AgentsProvider";
import { useAgentTx } from "@/components/agents/useAgentTx";

export type Decision = "accepted" | "rejected";
export type ApprovePhase = "idle" | "preparing" | "signing" | "confirming" | "done" | "error";

interface AiInfo {
  configured: boolean;
  model: string | null;
  reason: string | null;
}

interface Stored {
  baseVersion: number;
  draft: Strategy;
  decisions: Record<string, Decision>;
}

const storageKey = (id: string) => `solo:studio:${id}`;
const sameRules = (a: Strategy, b: Strategy) =>
  canonicalJson({ ...a, version: 0 }) === canonicalJson({ ...b, version: 0 });

export function useStudio(agentId: string) {
  const { upsert } = useAgents();
  const tx = useAgentTx();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [versions, setVersions] = useState<StrategyVersion[]>([]);
  const [messages, setMessages] = useState<TrainingMessage[]>([]);
  const [ai, setAi] = useState<AiInfo | null>(null);
  const [draft, setDraftState] = useState<Strategy | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [loadError, setLoadError] = useState<{ status: number; message: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [animateId, setAnimateId] = useState<string | null>(null);
  const [approve, setApprove] = useState<{ phase: ApprovePhase; signature?: string; hash?: string; version?: number; error?: string; warnings?: string[] }>({ phase: "idle" });
  const loaded = useRef(false);

  const base: Strategy | null = useMemo(() => {
    if (!agent) return null;
    return versions[0]?.strategy ?? defaultStrategy({ limits: agent.limits, allowedTokens: agent.allowedTokens });
  }, [agent, versions]);

  const ctx = useMemo(() => (agent ? { limits: agent.limits, allowedTokens: agent.allowedTokens } : null), [agent]);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [detail, strat, train] = await Promise.all([
        apiFetch<{ agent: Agent }>(`/api/agents/${agentId}`),
        apiFetch<{ versions: StrategyVersion[] }>(`/api/agents/${agentId}/strategies`),
        apiFetch<{ messages: TrainingMessage[]; ai: AiInfo }>(`/api/agents/${agentId}/train`),
      ]);
      setAgent(detail.agent);
      setVersions(strat.versions);
      setMessages(train.messages);
      setAi(train.ai);
      localStorage.setItem("solo:lastStudioAgent", agentId);
    } catch (e) {
      setLoadError({ status: e instanceof ApiError ? e.status : 500, message: (e as Error).message });
    }
  }, [agentId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Restore the in-progress draft for this agent, if it was built on the current approved version.
  useEffect(() => {
    if (!base || loaded.current) return;
    loaded.current = true;
    try {
      const raw = localStorage.getItem(storageKey(agentId));
      const stored = raw ? (JSON.parse(raw) as Stored) : null;
      const parsed = stored ? strategySchema.safeParse(stored.draft) : null;
      if (stored && parsed?.success && stored.baseVersion === base.version) {
        setDraftState(parsed.data);
        setDecisions(stored.decisions ?? {});
        return;
      }
    } catch {
      // ignore corrupt local state
    }
    setDraftState(base);
  }, [base, agentId]);

  useEffect(() => {
    if (!draft || !base) return;
    const stored: Stored = { baseVersion: base.version, draft, decisions };
    localStorage.setItem(storageKey(agentId), JSON.stringify(stored));
  }, [draft, decisions, base, agentId]);

  /** Every edit goes through the on-chain clamp, so the draft can never exceed the limits. */
  const setDraft = useCallback(
    (next: Strategy) => {
      if (!ctx) return;
      setDraftState(clampStrategy(next, ctx).strategy);
      setApprove((a) => (a.phase === "done" || a.phase === "error" ? { phase: "idle" } : a));
    },
    [ctx],
  );

  /** Applies a candidate draft if it passes the strict schema; returns an error message otherwise. */
  const commit = useCallback(
    (next: Strategy): string | void => {
      if (!ctx) return "Still loading";
      const clamped = clampStrategy(next, ctx).strategy;
      const err = strategyError(clamped);
      if (err) return err;
      setDraft(clamped);
    },
    [ctx, setDraft],
  );

  const applyOne = useCallback(
    (change: StrategyChange): string | void => {
      if (!draft || !agent) return "Still loading";
      return commit(applyChange(draft, change, defaultRisk(agent.limits)));
    },
    [draft, agent, commit],
  );

  const decide = (messageId: string, index: number, decision: Decision) =>
    setDecisions((d) => ({ ...d, [`${messageId}:${index}`]: decision }));

  const accept = (messageId: string, index: number, change: StrategyChange): string | void => {
    const err = applyOne(change);
    if (err) return err;
    decide(messageId, index, "accepted");
  };

  const reject = (messageId: string, index: number) => decide(messageId, index, "rejected");

  /** Accepts every undecided proposal in a message; skips any that would make the strategy invalid. */
  const acceptAll = (message: TrainingMessage) => {
    if (!draft || !agent || !ctx) return;
    let next = draft;
    const d: Record<string, Decision> = {};
    message.proposedChanges.forEach((c, i) => {
      if (decisions[`${message.id}:${i}`]) return;
      const candidate = clampStrategy(applyChange(next, c, defaultRisk(agent.limits)), ctx).strategy;
      if (strategyError(candidate)) return;
      next = candidate;
      d[`${message.id}:${i}`] = "accepted";
    });
    setDraft(next);
    setDecisions((prev) => ({ ...prev, ...d }));
  };

  const send = async (text: string) => {
    if (!draft || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const { userMessage, agentMessage } = await apiFetch<{ userMessage: TrainingMessage; agentMessage: TrainingMessage }>(
        `/api/agents/${agentId}/train`,
        { body: { message: text, strategy: draft } },
      );
      setMessages((m) => [...m, userMessage, agentMessage]);
      setAnimateId(agentMessage.id);
      return true;
    } catch (e) {
      setSendError((e as Error).message);
      return false;
    } finally {
      setSending(false);
    }
  };

  const resetDraft = () => {
    if (base) setDraftState(base);
    setDecisions({});
  };

  const revertTo = (v: StrategyVersion) => {
    if (base) setDraft({ ...v.strategy, version: base.version });
  };

  const approveDraft = async () => {
    if (!draft || !agent) return;
    try {
      setApprove({ phase: "preparing" });
      const prepared = await apiFetch<{ version: number; hash: string; strategy: Strategy; warnings: string[] }>(
        `/api/agents/${agentId}/strategies`,
        { body: { action: "prepare", strategy: draft } },
      );
      setApprove({ phase: "signing", hash: prepared.hash, version: prepared.version, warnings: prepared.warnings });
      const signature = await tx.updateStrategy(agent.onchainAddress, prepared.hash, prepared.version);
      setApprove((a) => ({ ...a, phase: "confirming", signature }));

      let confirmed: { version: StrategyVersion; agent: Agent } | null = null;
      for (let i = 0; i < 4 && !confirmed; i++) {
        try {
          confirmed = await apiFetch(`/api/agents/${agentId}/strategies`, {
            body: { action: "confirm", version: prepared.version, signature },
          });
        } catch (e) {
          if (!(e instanceof ApiError) || e.status !== 409 || i === 3) throw e;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      if (!confirmed) throw new Error("Couldn't confirm the on-chain update.");
      const approved = confirmed.version;
      setVersions((v) => [approved, ...v.filter((x) => x.version !== approved.version)]);
      setAgent(confirmed.agent);
      upsert(confirmed.agent);
      setDraftState(confirmed.version.strategy);
      setDecisions({});
      setApprove((a) => ({ ...a, phase: "done", signature }));
    } catch (e) {
      setApprove((a) => ({
        ...a,
        phase: "error",
        error: a.phase === "signing" ? friendlyTxError(e) : (e as Error).message,
      }));
    }
  };

  const refreshAgent = useCallback(async () => {
    const detail = await apiFetch<{ agent: Agent }>(`/api/agents/${agentId}`);
    setAgent(detail.agent);
    upsert(detail.agent);
    return detail.agent;
  }, [agentId, upsert]);

  return {
    agent,
    versions,
    messages,
    ai,
    draft,
    base,
    dirty: Boolean(draft && base && !sameRules(draft, base)),
    decisions,
    loadError,
    reload: load,
    sending,
    sendError,
    animateId,
    clearAnimate: () => setAnimateId(null),
    send,
    accept,
    reject,
    acceptAll,
    applyOne,
    commit,
    resetDraft,
    revertTo,
    approve,
    approveDraft,
    refreshAgent,
    txReady: tx.ready,
    updateLimitsTx: tx.updateLimits,
  };
}

export type StudioApi = ReturnType<typeof useStudio>;
export type { ProposedChange };
