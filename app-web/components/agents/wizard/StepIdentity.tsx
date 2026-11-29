"use client";

import { Input } from "@/components/ui/Input";
import { AVATARS } from "@/lib/agents/avatars";
import { MAX_AGENT_NAME_BYTES } from "@/lib/validation/agent";
import { cn } from "@/lib/utils/cn";
import { AgentAvatar } from "../AgentAvatar";
import type { AgentDraft, DraftUpdate } from "./types";

export function StepIdentity({ draft, update, nameError }: { draft: AgentDraft; update: DraftUpdate; nameError?: string }) {
  const bytes = new TextEncoder().encode(draft.name.trim()).length;
  return (
    <div className="space-y-6">
      <Input
        label="Agent name"
        name="agent-name"
        placeholder="e.g. SOL Hunter"
        value={draft.name}
        maxLength={40}
        autoFocus
        onChange={(e) => update({ name: e.target.value })}
        error={nameError}
        hint={`${bytes}/${MAX_AGENT_NAME_BYTES} bytes · stored on-chain`}
      />
      <div>
        <p className="label mb-3">Avatar</p>
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
          {AVATARS.map((a) => {
            const selected = draft.avatar === a.id;
            return (
              <button
                key={a.id}
                type="button"
                aria-label={`Avatar ${a.id}`}
                aria-pressed={selected}
                onClick={() => update({ avatar: a.id })}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-2xl border p-1.5 transition-all",
                  selected ? "border-brand-2 bg-surface-2 shadow-[0_0_20px_-6px_rgba(59,130,246,0.7)]" : "border-border hover:border-muted/50",
                )}
              >
                <AgentAvatar avatar={a.id} size={52} ring={false} className="h-full w-full" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
