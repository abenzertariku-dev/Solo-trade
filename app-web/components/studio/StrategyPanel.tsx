"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Braces, Plus } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Rule, RuleKind } from "@/lib/strategy/changes";
import { moveConditionAt, removeConditionAt, replaceConditionAt, strategyToRules, type RuleItem } from "@/lib/strategy/view";
import { applyChange } from "@/lib/strategy/changes";
import { defaultRisk } from "@/lib/strategy/clamp";
import { canonicalJson } from "@/lib/strategy/hash";
import { ApproveBar } from "./ApproveBar";
import { GROUP_META, GROUP_ORDER } from "./groups";
import { RuleCard } from "./RuleCard";
import { DEFAULT_RULE, RuleEditor } from "./RuleEditor";
import type { StudioApi } from "./useStudio";
import { VersionList } from "./VersionList";

const ADDABLE: RuleKind[] = ["entry_condition", "exit_condition", "take_profit", "stop_loss", "trailing_stop", "max_volatility", "min_volume"];
const REMOVABLE: RuleKind[] = ["entry_condition", "exit_condition", "take_profit", "stop_loss", "trailing_stop", "max_volatility", "min_volume"];

/** Highlights cards whose text changed since the previous render (e.g. right after Accept). */
function useChangedIds(items: RuleItem[]) {
  const prev = useRef<Map<string, string> | null>(null);
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const sig = JSON.stringify(items.map((i) => [i.id, i.rule]));
  useEffect(() => {
    const now = new Map(items.map((i) => [i.id, JSON.stringify(i.rule)]));
    if (prev.current) {
      const diff = new Set([...now].filter(([id, v]) => prev.current!.get(id) !== v).map(([id]) => id));
      if (diff.size) {
        setChanged(diff);
        const t = setTimeout(() => setChanged(new Set()), 1600);
        prev.current = now;
        return () => clearTimeout(t);
      }
    }
    prev.current = now;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the rule signature
  }, [sig]);
  return changed;
}

export function StrategyPanel({ studio }: { studio: StudioApi }) {
  const { draft, agent, base, versions, dirty } = studio;
  const [adding, setAdding] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const items = useMemo(() => (draft ? strategyToRules(draft) : []), [draft]);
  const changed = useChangedIds(items);
  if (!draft || !agent || !base) return null;

  const saveItem = (item: RuleItem, rule: Rule): string | void => {
    if ((rule.kind === "entry_condition" || rule.kind === "exit_condition") && item.index !== undefined) {
      return studio.commit(replaceConditionAt(draft, rule.kind === "entry_condition" ? "entry" : "exit", item.index, rule.condition));
    }
    return studio.commit(applyChange(draft, { action: "update", rule, reason: "" }, defaultRisk(agent.limits)));
  };

  const deleteItem = (item: RuleItem) => {
    if ((item.rule.kind === "entry_condition" || item.rule.kind === "exit_condition") && item.index !== undefined) {
      studio.commit(removeConditionAt(draft, item.rule.kind === "entry_condition" ? "entry" : "exit", item.index));
    } else studio.commit(applyChange(draft, { action: "remove", rule: item.rule, reason: "" }, defaultRisk(agent.limits)));
  };

  const conditionCount = (kind: RuleKind) =>
    kind === "entry_condition" ? draft.entry.conditions.length : kind === "exit_condition" ? (draft.exit.conditions?.length ?? 0) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">Live strategy</h2>
          {dirty ? <Badge tone="warn">Draft · unsaved</Badge> : base.version > 0 ? <Badge tone="up">v{base.version} on-chain</Badge> : <Badge>New</Badge>}
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setShowJson((s) => !s)}>
            <Braces className="h-4 w-4" /> {showJson ? "Rules" : "View JSON"}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)} disabled={adding || showJson}>
            <Plus className="h-4 w-4" /> Add rule
          </Button>
        </div>
      </div>

      {adding && (
        <div className="rounded-xl border border-brand-2/40 bg-surface-2/60 p-3.5">
          <RuleEditor
            initial={DEFAULT_RULE.entry_condition}
            kinds={ADDABLE}
            saveLabel="Add rule"
            onCancel={() => setAdding(false)}
            onSave={(rule) => {
              const err = studio.commit(applyChange(draft, { action: "add", rule, reason: "" }, defaultRisk(agent.limits)));
              if (!err) setAdding(false);
              return err;
            }}
          />
        </div>
      )}

      {showJson ? (
        <pre className="max-h-[480px] overflow-auto rounded-xl border border-border bg-[#0d0d10] p-4 text-xs leading-relaxed text-[#c9c9d1]">
          {JSON.stringify(JSON.parse(canonicalJson(draft)), null, 2)}
        </pre>
      ) : (
        GROUP_ORDER.map((group) => {
          const groupItems = items.filter((i) => i.group === group);
          const meta = GROUP_META[group];
          const Icon = meta.icon;
          return (
            <section key={group}>
              <p className={`mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${meta.text}`}>
                <Icon className="h-3.5 w-3.5" /> {group === "entry" ? "Entry (when to buy)" : meta.label}
              </p>
              {groupItems.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-3.5 py-3 text-sm text-muted">
                  {group === "entry" ? "No entry rules yet. Tell your agent when to buy." : group === "exit" ? "No exit rules yet." : "None"}
                </p>
              ) : (
                <motion.div layout className="space-y-2">
                  <AnimatePresence initial={false}>
                    {groupItems.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.2 }}
                      >
                        <RuleCard
                          item={item}
                          timeframe={draft.timeframe}
                          highlight={changed.has(item.id)}
                          onSave={(r) => saveItem(item, r)}
                          onDelete={REMOVABLE.includes(item.rule.kind) ? () => deleteItem(item) : undefined}
                          onMove={
                            item.index !== undefined
                              ? (d) =>
                                  studio.commit(
                                    moveConditionAt(draft, item.rule.kind === "entry_condition" ? "entry" : "exit", item.index!, d),
                                  )
                              : undefined
                          }
                          canMoveUp={item.index !== undefined && item.index > 0}
                          canMoveDown={item.index !== undefined && item.index < conditionCount(item.rule.kind) - 1}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </section>
          );
        })
      )}

      <ApproveBar studio={studio} />

      <section>
        <p className="label mb-2">Strategy versions</p>
        <VersionList versions={versions} draft={draft} onRevert={studio.revertTo} />
      </section>
    </div>
  );
}
