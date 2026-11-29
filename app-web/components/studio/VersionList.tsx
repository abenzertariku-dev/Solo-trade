"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { GitCompare, History, Undo2 } from "lucide-react";
import { ExplorerLink } from "@/components/agents/TxLink";
import { EmptyState } from "@/components/ui/States";
import type { StrategyVersion } from "@/lib/db/strategies";
import { diffStrategies, type DiffLine } from "@/lib/strategy/view";
import type { Strategy } from "@/lib/validation/strategy";
import { cn } from "@/lib/utils/cn";

function Diff({ lines }: { lines: DiffLine[] }) {
  if (lines.length === 0) return <p className="text-xs text-muted">Identical rules.</p>;
  return (
    <ul className="space-y-1 text-xs">
      {lines.map((l, i) => (
        <li
          key={i}
          className={cn(
            "rounded-md px-2 py-1",
            l.type === "added" && "bg-up/10 text-up",
            l.type === "removed" && "bg-down/10 text-down line-through",
            l.type === "changed" && "bg-warn/10 text-warn",
          )}
        >
          {l.type === "added" ? "+ " : l.type === "removed" ? "− " : "~ "}
          {l.type === "changed" ? (
            <>
              <span className="opacity-70 line-through">{l.before}</span> → {l.text}
            </>
          ) : (
            l.text
          )}
        </li>
      ))}
    </ul>
  );
}

export function VersionList({
  versions,
  draft,
  onRevert,
}: {
  versions: StrategyVersion[];
  draft: Strategy;
  onRevert: (v: StrategyVersion) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);

  if (versions.length === 0) {
    return <EmptyState icon={History} title="No versions yet" description="Approved versions appear here with their on-chain fingerprint." className="py-5" />;
  }

  return (
    <ul className="space-y-2">
      {versions.map((v, i) => {
        const prev = versions[i + 1];
        const expanded = open === v.version;
        return (
          <li key={v.id} className="rounded-xl border border-border bg-surface-2/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  Version {v.version}
                  {i === 0 && <span className="ml-2 text-[11px] font-semibold uppercase tracking-wide text-up">Live</span>}
                </p>
                <p className="tabular text-xs text-muted">
                  {new Date(v.createdAt).toLocaleString()} · {v.hash.slice(0, 8)}…
                  {v.onchainSignature && (
                    <>
                      {" · "}
                      <ExplorerLink value={v.onchainSignature} kind="tx" chars={4} />
                    </>
                  )}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : v.version)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs text-muted hover:bg-surface-2 hover:text-text"
                >
                  <GitCompare className="h-3.5 w-3.5" /> Diff
                </button>
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => onRevert(v)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs text-muted hover:bg-surface-2 hover:text-text"
                  >
                    <Undo2 className="h-3.5 w-3.5" /> Revert to this
                  </button>
                )}
              </div>
            </div>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 space-y-3 border-t border-border pt-3">
                    <div>
                      <p className="label mb-1.5">{prev ? `Changes from v${prev.version}` : "Initial rules"}</p>
                      <Diff lines={diffStrategies(prev?.strategy ?? { ...v.strategy, entry: { ...v.strategy.entry, conditions: [] }, exit: {} }, v.strategy)} />
                    </div>
                    <div>
                      <p className="label mb-1.5">Current draft vs v{v.version}</p>
                      <Diff lines={diffStrategies(v.strategy, draft)} />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
