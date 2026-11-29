"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ArrowUp, KeyRound } from "lucide-react";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { cn } from "@/lib/utils/cn";
import { AgentBubble, AgentMessage, TypingIndicator } from "./AgentMessage";
import type { StudioApi } from "./useStudio";

const SUGGESTIONS = [
  "Never risk more than 2% per trade",
  "Take profit at 8%",
  "Buy SOL when RSI is below 30",
  "Don't trade when volatility is extreme",
];

export function ChatPanel({ studio, onUpdateLimits }: { studio: StudioApi; onUpdateLimits: () => void }) {
  const { agent, messages, ai, draft, sending, sendError } = studio;
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, sending]);

  if (!agent || !draft) return null;
  const disabled = !ai?.configured || sending;

  const submit = async (value: string) => {
    const v = value.trim();
    if (!v || disabled) return;
    setText("");
    const ok = await studio.send(v);
    if (!ok) setText(v);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
        <AgentBubble avatar={agent.avatar}>
          <div className="rounded-2xl rounded-tl-md border border-border bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed">
            Hi, I&apos;m <span className="font-semibold">{agent.name}</span>. Tell me how you want me to trade, in plain
            English. I&apos;ll turn it into rules you can review, and I&apos;ll always stay inside the limits locked on Solana.
          </div>
        </AgentBubble>

        {messages.map((m) =>
          m.role === "user" ? (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-brand-2/15 px-3.5 py-2.5 text-sm"
            >
              {m.content}
            </motion.div>
          ) : (
            <AgentMessage
              key={m.id}
              message={m}
              avatar={agent.avatar}
              timeframe={draft.timeframe}
              animate={studio.animateId === m.id}
              decisions={studio.decisions}
              onAccept={(i, c) => studio.accept(m.id, i, c)}
              onReject={(i) => studio.reject(m.id, i)}
              onAcceptAll={() => studio.acceptAll(m)}
              onUpdateLimits={onUpdateLimits}
              onAnimated={studio.clearAnimate}
            />
          ),
        )}
        {sending && <TypingIndicator avatar={agent.avatar} />}
      </div>

      <div className="border-t border-border p-3 sm:p-4">
        {ai && !ai.configured ? (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-warn/30 bg-warn/5 p-3 text-sm text-warn">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              AI chat isn&apos;t set up: {ai.reason}. Set <code>AI_PROVIDER</code> and its API key in <code>app-web/.env.local</code>. You
              can still build rules by hand in the strategy panel.
            </span>
          </div>
        ) : (
          sendError && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-down/30 bg-down/5 p-3 text-sm text-down">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {sendError}
            </div>
          )
        )}

        <div className="-mx-1 mb-2.5 flex gap-2 overflow-x-auto px-1 pb-1">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={disabled}
              onClick={() => void submit(s)}
              className="shrink-0 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs text-muted transition-colors hover:border-brand-2/50 hover:text-text disabled:opacity-40"
            >
              {s}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(text);
          }}
          className="flex items-end gap-2"
        >
          <AgentAvatar avatar={agent.avatar} size={36} ring={false} className="hidden sm:inline-flex" />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit(text);
              }
            }}
            rows={1}
            maxLength={1000}
            disabled={!ai?.configured}
            placeholder={`Tell ${agent.name} how to trade…`}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-border bg-surface-2 px-3.5 py-3 text-sm placeholder:text-muted/70 focus:border-brand-2/60 focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={disabled || !text.trim()}
            aria-label="Send"
            className={cn("bg-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40")}
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
