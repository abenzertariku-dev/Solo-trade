"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Check, Pencil, X } from "lucide-react";
import type { ProposedChange } from "@/lib/ai/parseStrategy";
import { RULE_GROUP, type StrategyChange } from "@/lib/strategy/changes";
import { describeRule, RULE_TITLES } from "@/lib/strategy/describe";
import type { Timeframe } from "@/lib/validation/strategy";
import { cn } from "@/lib/utils/cn";
import { GROUP_META } from "./groups";
import { RuleEditor } from "./RuleEditor";
import type { Decision } from "./useStudio";

const ACTION_LABEL = { add: "Add", update: "Change", remove: "Remove" } as const;

export function ProposalCard({
  change,
  timeframe,
  decision,
  onAccept,
  onReject,
  onUpdateLimits,
  delay = 0,
}: {
  change: ProposedChange;
  timeframe: Timeframe;
  decision?: Decision;
  onAccept: (change: StrategyChange) => string | void;
  onReject: () => void;
  onUpdateLimits?: () => void;
  delay?: number;
}) {
  const [editing, setEditing] = useState(false);
  const group = RULE_GROUP[change.rule.kind];
  const meta = GROUP_META[group];
  const Icon = meta.icon;
  const done = Boolean(decision);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25, delay, ease: "easeOut" }}
      className={cn(
        "rounded-xl border border-border border-l-[3px] bg-surface px-3.5 py-3",
        meta.border,
        decision === "rejected" && "opacity-50",
      )}
    >
      <div className="flex items-start gap-3">
        <span className={cn("mt-0.5 rounded-lg p-1.5", meta.bg)}>
          <Icon className={cn("h-3.5 w-3.5", meta.text)} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn("text-[11px] font-semibold uppercase tracking-wide", meta.text)}>
            {ACTION_LABEL[change.action]} · {RULE_TITLES[change.rule.kind]}
          </p>
          <p className={cn("mt-0.5 text-sm", change.action === "remove" && "line-through decoration-muted")}>
            {describeRule(change.rule, timeframe)}
          </p>
          {change.reason && <p className="mt-1 text-xs italic text-muted">“{change.reason}”</p>}
          {change.warning && (
            <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-warn/10 px-2.5 py-1.5 text-xs text-warn">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {change.warning}{" "}
                {onUpdateLimits && (
                  <button type="button" onClick={onUpdateLimits} className="font-semibold underline underline-offset-2">
                    Update limits?
                  </button>
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {editing && !done && (
        <div className="mt-3 border-t border-border pt-3">
          <RuleEditor
            initial={change.rule}
            saveLabel="Save & accept"
            onCancel={() => setEditing(false)}
            onSave={(rule) => onAccept({ ...change, rule })}
          />
        </div>
      )}

      {!editing && (
        <div className="mt-3 flex items-center gap-1.5 pl-10">
          {done ? (
            <span className={cn("text-xs font-medium", decision === "accepted" ? "text-up" : "text-muted")}>
              {decision === "accepted" ? "✓ Added to strategy" : "Rejected"}
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onAccept(change)}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-up/15 px-2.5 text-xs font-semibold text-up hover:bg-up/25"
              >
                <Check className="h-3.5 w-3.5" /> Accept
              </button>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-surface-2 px-2.5 text-xs font-medium text-text hover:bg-[#23232a]"
              >
                <Pencil className="h-3 w-3" /> Edit
              </button>
              <button
                type="button"
                onClick={onReject}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-surface-2 hover:text-down"
              >
                <X className="h-3.5 w-3.5" /> Reject
              </button>
            </>
          )}
        </div>
      )}
    </motion.div>
  );
}
