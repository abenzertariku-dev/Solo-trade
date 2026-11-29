"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Pencil, Trash2 } from "lucide-react";
import type { Rule } from "@/lib/strategy/changes";
import { describeRule, RULE_TITLES } from "@/lib/strategy/describe";
import type { RuleItem } from "@/lib/strategy/view";
import type { Timeframe } from "@/lib/validation/strategy";
import { cn } from "@/lib/utils/cn";
import { GROUP_META } from "./groups";
import { RuleEditor } from "./RuleEditor";

const iconBtn = "rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:opacity-30";

export function RuleCard({
  item,
  timeframe,
  onSave,
  onDelete,
  onMove,
  canMoveUp,
  canMoveDown,
  highlight,
}: {
  item: RuleItem;
  timeframe: Timeframe;
  onSave: (rule: Rule) => string | void;
  onDelete?: () => void;
  onMove?: (delta: -1 | 1) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  highlight?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const meta = GROUP_META[item.group];

  return (
    <div
      className={cn(
        "rounded-xl border border-border border-l-[3px] bg-surface-2/60 px-3.5 py-3 transition-shadow",
        meta.border,
        highlight && "shadow-[0_0_0_1px_rgba(31,227,154,0.35),0_0_24px_-8px_rgba(31,227,154,0.6)]",
      )}
    >
      {editing ? (
        <RuleEditor
          initial={item.rule}
          onCancel={() => setEditing(false)}
          onSave={(r) => {
            const err = onSave(r);
            if (!err) setEditing(false);
            return err;
          }}
        />
      ) : (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className={cn("text-[11px] font-semibold uppercase tracking-wide", meta.text)}>{RULE_TITLES[item.rule.kind]}</p>
            <p className="mt-0.5 text-sm">{describeRule(item.rule, timeframe)}</p>
          </div>
          <div className="flex shrink-0 items-center">
            {onMove && (
              <>
                <button type="button" className={iconBtn} disabled={!canMoveUp} onClick={() => onMove(-1)} aria-label="Move up">
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button type="button" className={iconBtn} disabled={!canMoveDown} onClick={() => onMove(1)} aria-label="Move down">
                  <ChevronDown className="h-4 w-4" />
                </button>
              </>
            )}
            <button type="button" className={iconBtn} onClick={() => setEditing(true)} aria-label="Edit rule">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {onDelete && (
              <button type="button" className={cn(iconBtn, "hover:text-down")} onClick={onDelete} aria-label="Delete rule">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
