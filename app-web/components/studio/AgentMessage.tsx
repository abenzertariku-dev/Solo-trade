"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCheck, HelpCircle } from "lucide-react";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import type { TrainingMessage } from "@/lib/db/training";
import type { StrategyChange } from "@/lib/strategy/changes";
import type { Timeframe } from "@/lib/validation/strategy";
import { ProposalCard } from "./ProposalCard";
import type { Decision } from "./useStudio";

/** Reveals text progressively for a streaming feel. Text is the real reply; nothing is invented. */
function useTypewriter(text: string, active: boolean, onDone?: () => void) {
  const [shown, setShown] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) return;
    setShown(0);
    const step = Math.max(1, Math.round(text.length / 90));
    const id = setInterval(() => {
      setShown((n) => {
        const next = Math.min(text.length, n + step);
        if (next >= text.length) {
          clearInterval(id);
          onDone?.();
        }
        return next;
      });
    }, 16);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per message
  }, [active, text]);
  return { text: text.slice(0, shown), done: shown >= text.length };
}

export function AgentBubble({ avatar, children }: { avatar: string; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="flex gap-2.5">
      <AgentAvatar avatar={avatar} size={32} ring={false} className="mt-0.5" />
      <div className="min-w-0 max-w-[92%] space-y-2.5">{children}</div>
    </motion.div>
  );
}

export function AgentMessage({
  message,
  avatar,
  timeframe,
  animate,
  decisions,
  onAccept,
  onReject,
  onAcceptAll,
  onUpdateLimits,
  onAnimated,
}: {
  message: TrainingMessage;
  avatar: string;
  timeframe: Timeframe;
  animate: boolean;
  decisions: Record<string, Decision>;
  onAccept: (index: number, change: StrategyChange) => string | void;
  onReject: (index: number) => void;
  onAcceptAll: () => void;
  onUpdateLimits: () => void;
  onAnimated: () => void;
}) {
  const typed = useTypewriter(message.content, animate, onAnimated);
  const pending = message.proposedChanges.filter((_, i) => !decisions[`${message.id}:${i}`]).length;

  return (
    <AgentBubble avatar={avatar}>
      <div className="rounded-2xl rounded-tl-md border border-border bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed">
        {typed.text}
        {!typed.done && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-brand-2" />}
      </div>

      {typed.done && message.clarifyingQuestion && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 py-2 text-sm"
        >
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b98aff]" />
          {message.clarifyingQuestion}
        </motion.div>
      )}

      {typed.done && message.proposedChanges.length > 0 && (
        <div className="space-y-2">
          {message.proposedChanges.map((change, i) => (
            <ProposalCard
              key={i}
              change={change}
              timeframe={timeframe}
              decision={decisions[`${message.id}:${i}`]}
              onAccept={(c) => onAccept(i, c)}
              onReject={() => onReject(i)}
              onUpdateLimits={change.warning ? onUpdateLimits : undefined}
              delay={animate ? i * 0.08 : 0}
            />
          ))}
          {pending > 1 && (
            <button
              type="button"
              onClick={onAcceptAll}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-up/30 px-3 text-xs font-semibold text-up hover:bg-up/10"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Accept all {pending}
            </button>
          )}
        </div>
      )}
    </AgentBubble>
  );
}

export function TypingIndicator({ avatar }: { avatar: string }) {
  return (
    <AgentBubble avatar={avatar}>
      <div className="inline-flex items-center gap-1 rounded-2xl rounded-tl-md border border-border bg-surface-2 px-4 py-3" aria-label="Agent is thinking">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-muted"
            animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
    </AgentBubble>
  );
}
