import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type Tone = "neutral" | "up" | "down" | "warn" | "accent" | "info";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted border-border",
  up: "bg-up/10 text-up border-up/25",
  down: "bg-down/10 text-down border-down/25",
  warn: "bg-warn/10 text-warn border-warn/30",
  accent: "bg-accent/10 text-[#b98aff] border-accent/30",
  info: "bg-brand-2/10 text-[#7fb0ff] border-brand-2/30",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  dot?: boolean;
}

export function Badge({ tone = "neutral", dot, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold uppercase tracking-wide",
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/** Persistent safety label shown on every simulated balance. */
export function VirtualFundsBadge({ className }: { className?: string }) {
  return (
    <Badge tone="warn" className={className}>
      Virtual funds
    </Badge>
  );
}

export function DemoDataBadge({ className }: { className?: string }) {
  return (
    <Badge tone="neutral" className={className}>
      Demo data
    </Badge>
  );
}
