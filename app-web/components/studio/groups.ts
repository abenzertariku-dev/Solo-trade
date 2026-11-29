import { Filter, LogIn, LogOut, Settings2, ShieldAlert, type LucideIcon } from "lucide-react";
import type { RuleGroup } from "@/lib/strategy/changes";

export const GROUP_META: Record<RuleGroup, { label: string; icon: LucideIcon; border: string; text: string; bg: string }> = {
  entry: { label: "Entry", icon: LogIn, border: "border-l-up", text: "text-up", bg: "bg-up/10" },
  exit: { label: "Exit", icon: LogOut, border: "border-l-brand-2", text: "text-[#7fb0ff]", bg: "bg-brand-2/10" },
  risk: { label: "Risk", icon: ShieldAlert, border: "border-l-warn", text: "text-warn", bg: "bg-warn/10" },
  filter: { label: "Filters", icon: Filter, border: "border-l-accent", text: "text-[#b98aff]", bg: "bg-accent/10" },
  setup: { label: "Setup", icon: Settings2, border: "border-l-muted", text: "text-muted", bg: "bg-surface-2" },
};

export const GROUP_ORDER: RuleGroup[] = ["entry", "exit", "risk", "filter", "setup"];
