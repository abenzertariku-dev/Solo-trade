"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TOKENS } from "@/lib/agents/tokens";
import { ruleSchema, type Rule, type RuleKind } from "@/lib/strategy/changes";
import { RULE_TITLES } from "@/lib/strategy/describe";
import { CONDITION_TYPES, conditionSchema, TIMEFRAMES, type Condition, type ConditionType } from "@/lib/validation/strategy";
import { cn } from "@/lib/utils/cn";

const CONDITION_LABELS: Record<ConditionType, string> = {
  price_change_pct: "Price change %",
  rsi: "RSI",
  sma_cross: "SMA crossover",
  price_vs_sma: "Price vs SMA",
  volume_change_pct: "Volume change %",
  volatility_pct: "Volatility %",
};

const DEFAULT_CONDITION: Record<ConditionType, Condition> = {
  price_change_pct: { type: "price_change_pct", lookbackBars: 24, op: "<", value: -5 },
  rsi: { type: "rsi", period: 14, op: "<", value: 30 },
  sma_cross: { type: "sma_cross", fast: 20, slow: 50, direction: "above" },
  price_vs_sma: { type: "price_vs_sma", period: 50, op: ">" },
  volume_change_pct: { type: "volume_change_pct", lookbackBars: 24, op: ">", value: 50 },
  volatility_pct: { type: "volatility_pct", lookbackBars: 24, op: "<", value: 5 },
};

export const DEFAULT_RULE: Record<RuleKind, Rule> = {
  entry_condition: { kind: "entry_condition", condition: DEFAULT_CONDITION.rsi },
  exit_condition: { kind: "exit_condition", condition: { type: "rsi", period: 14, op: ">", value: 70 } },
  entry_logic: { kind: "entry_logic", logic: "ALL" },
  take_profit: { kind: "take_profit", pct: 8 },
  stop_loss: { kind: "stop_loss", pct: 4 },
  trailing_stop: { kind: "trailing_stop", pct: 3 },
  position_size: { kind: "position_size", pct: 2 },
  max_open_positions: { kind: "max_open_positions", count: 1 },
  max_daily_loss: { kind: "max_daily_loss", pct: 3 },
  max_volatility: { kind: "max_volatility", pct: 8 },
  min_volume: { kind: "min_volume", usd: 1_000_000 },
  timeframe: { kind: "timeframe", timeframe: "1h" },
  tokens: { kind: "tokens", tokens: ["SOL"] },
};

const field = "h-10 rounded-xl border border-border bg-surface-2 px-3 text-sm focus:border-brand-2/60 focus:outline-none";

function Num({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] uppercase tracking-wide text-muted">{label}</span>
      <input
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
        className={cn(field, "tabular w-24")}
      />
    </label>
  );
}

function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] uppercase tracking-wide text-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className={field}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const OPS = [
  { value: "<" as const, label: "below / less than" },
  { value: ">" as const, label: "above / more than" },
];

function ConditionFields({ c, onChange }: { c: Condition; onChange: (c: Condition) => void }) {
  const set = (patch: Partial<Condition>) => onChange({ ...c, ...patch } as Condition);
  return (
    <>
      <Select
        label="Signal"
        value={c.type}
        options={CONDITION_TYPES.map((t) => ({ value: t, label: CONDITION_LABELS[t] }))}
        onChange={(t) => onChange(DEFAULT_CONDITION[t])}
      />
      {"lookbackBars" in c && <Num label="Bars back" value={c.lookbackBars} onChange={(v) => set({ lookbackBars: v })} />}
      {"period" in c && <Num label="Period" value={c.period} onChange={(v) => set({ period: v })} />}
      {c.type === "sma_cross" && (
        <>
          <Num label="Fast" value={c.fast} onChange={(v) => set({ fast: v })} />
          <Num label="Slow" value={c.slow} onChange={(v) => set({ slow: v })} />
          <Select
            label="Direction"
            value={c.direction}
            options={[
              { value: "above", label: "crosses above" },
              { value: "below", label: "crosses below" },
            ]}
            onChange={(v) => set({ direction: v })}
          />
        </>
      )}
      {"op" in c && <Select label="When" value={c.op} options={OPS} onChange={(v) => set({ op: v })} />}
      {"value" in c && <Num label="Value" step={0.5} value={c.value} onChange={(v) => set({ value: v })} />}
    </>
  );
}

/** No-code editor for one rule. Validates against the strict schema before saving. */
export function RuleEditor({
  initial,
  kinds,
  onSave,
  onCancel,
  saveLabel = "Save",
}: {
  initial: Rule;
  /** When set, the user can pick which kind of rule to create. */
  kinds?: RuleKind[];
  /** Return an error message to keep the editor open. */
  onSave: (rule: Rule) => string | void;
  onCancel: () => void;
  saveLabel?: string;
}) {
  const [rule, setRule] = useState<Rule>(initial);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const parsed = ruleSchema.safeParse(rule);
    const condOk =
      rule.kind === "entry_condition" || rule.kind === "exit_condition" ? conditionSchema.safeParse(rule.condition) : null;
    if (!parsed.success || (condOk && !condOk.success)) {
      const issue = (condOk && !condOk.success ? condOk.error : parsed.error)?.issues[0];
      return setError(issue ? `${issue.path.join(".") || "Value"}: ${issue.message}` : "Check the values");
    }
    const err = onSave(parsed.data);
    if (err) setError(err);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        {kinds && (
          <Select
            label="Rule"
            value={rule.kind}
            options={kinds.map((k) => ({ value: k, label: RULE_TITLES[k] }))}
            onChange={(k) => setRule(DEFAULT_RULE[k])}
          />
        )}
        {(rule.kind === "entry_condition" || rule.kind === "exit_condition") && (
          <ConditionFields c={rule.condition} onChange={(condition) => setRule({ ...rule, condition })} />
        )}
        {"pct" in rule && <Num label="Percent" step={0.5} value={rule.pct} onChange={(pct) => setRule({ ...rule, pct })} />}
        {rule.kind === "max_open_positions" && (
          <Num label="Positions" value={rule.count} onChange={(count) => setRule({ ...rule, count })} />
        )}
        {rule.kind === "min_volume" && (
          <Num label="USD" step={100000} value={rule.usd} onChange={(usd) => setRule({ ...rule, usd })} />
        )}
        {rule.kind === "entry_logic" && (
          <Select
            label="Logic"
            value={rule.logic}
            options={[
              { value: "ALL", label: "ALL rules match" },
              { value: "ANY", label: "ANY rule matches" },
            ]}
            onChange={(logic) => setRule({ ...rule, logic })}
          />
        )}
        {rule.kind === "timeframe" && (
          <Select
            label="Candles"
            value={rule.timeframe}
            options={TIMEFRAMES.map((t) => ({ value: t, label: t }))}
            onChange={(timeframe) => setRule({ ...rule, timeframe })}
          />
        )}
        {rule.kind === "tokens" && (
          <div className="flex flex-wrap gap-1.5">
            {TOKENS.map((t) => {
              const on = rule.tokens.includes(t.symbol);
              return (
                <button
                  key={t.symbol}
                  type="button"
                  onClick={() =>
                    setRule({
                      ...rule,
                      tokens: on ? rule.tokens.filter((x) => x !== t.symbol) : [...rule.tokens, t.symbol],
                    })
                  }
                  className={cn(
                    "h-9 rounded-lg border px-2.5 text-xs font-medium",
                    on ? "border-brand-2/60 bg-brand-2/10" : "border-border bg-surface-2 text-muted",
                  )}
                >
                  {t.symbol}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-down">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" onClick={save}>
          {saveLabel}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
