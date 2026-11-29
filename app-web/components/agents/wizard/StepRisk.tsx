"use client";

import { Check } from "lucide-react";
import { Slider } from "@/components/ui/Slider";
import { bpsToPct, LIMIT_RANGES, pctToBps, RISK_LEVELS, RISK_PRESETS } from "@/lib/agents/limits";
import { MAX_ALLOWED_TOKENS, TOKENS, type TokenSymbol } from "@/lib/agents/tokens";
import { cn } from "@/lib/utils/cn";
import type { AgentDraft, DraftUpdate } from "./types";

export function StepRisk({ draft, update }: { draft: AgentDraft; update: DraftUpdate }) {
  const toggleToken = (symbol: TokenSymbol) => {
    const has = draft.tokens.includes(symbol);
    if (has && draft.tokens.length === 1) return; // at least one token
    if (!has && draft.tokens.length >= MAX_ALLOWED_TOKENS) return;
    update({ tokens: has ? draft.tokens.filter((t) => t !== symbol) : [...draft.tokens, symbol] });
  };

  return (
    <div className="space-y-7">
      <div>
        <div className="mb-3 flex items-baseline justify-between">
          <p className="label">Allowed tokens</p>
          <span className="text-xs text-muted">
            {draft.tokens.length}/{MAX_ALLOWED_TOKENS} selected
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {TOKENS.map((t) => {
            const on = draft.tokens.includes(t.symbol);
            const disabled = !on && draft.tokens.length >= MAX_ALLOWED_TOKENS;
            return (
              <button
                key={t.symbol}
                type="button"
                aria-pressed={on}
                disabled={disabled}
                onClick={() => toggleToken(t.symbol)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-colors disabled:opacity-40",
                  on ? "border-brand-2/60 bg-brand-2/10 text-text" : "border-border bg-surface-2 text-muted hover:text-text",
                )}
              >
                {on && <Check className="h-3.5 w-3.5 text-brand-1" />}
                {t.symbol}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="label mb-3">Risk level</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {RISK_LEVELS.map((level) => {
            const p = RISK_PRESETS[level];
            const on = draft.riskLevel === level;
            return (
              <button
                key={level}
                type="button"
                aria-pressed={on}
                onClick={() => update({ riskLevel: level, limits: { ...p.limits } })}
                className={cn(
                  "rounded-2xl border p-4 text-left transition-colors",
                  on ? "border-brand-2/60 bg-brand-2/[0.07]" : "border-border bg-surface-2 hover:border-muted/40",
                )}
              >
                <p className="font-display text-sm font-semibold">{p.label}</p>
                <p className="mt-1 text-xs text-muted">{p.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-surface-2/50 p-4">
        <Slider
          label="Max trade size"
          value={bpsToPct(draft.limits.maxTradeBps)}
          {...LIMIT_RANGES.maxTradePct}
          format={(v) => `${v}% of portfolio`}
          onChange={(v) => update({ limits: { ...draft.limits, maxTradeBps: pctToBps(v) } })}
        />
        <Slider
          label="Max daily loss"
          value={bpsToPct(draft.limits.maxDailyLossBps)}
          {...LIMIT_RANGES.maxDailyLossPct}
          format={(v) => `${v}%`}
          onChange={(v) => update({ limits: { ...draft.limits, maxDailyLossBps: pctToBps(v) } })}
        />
        <Slider
          label="Max open positions"
          value={draft.limits.maxOpenPositions}
          {...LIMIT_RANGES.maxOpenPositions}
          onChange={(v) => update({ limits: { ...draft.limits, maxOpenPositions: v } })}
        />
        <p className="text-xs text-muted">
          These limits are written on-chain. The engine enforces them on every simulated trade, whatever the
          AI suggests.
        </p>
      </div>
    </div>
  );
}
