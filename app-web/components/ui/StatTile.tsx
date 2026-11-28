import { cn } from "@/lib/utils/cn";

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "neutral" | "up" | "down";
  className?: string;
}

const toneClass = { neutral: "text-text", up: "text-up", down: "text-down" } as const;

export function StatTile({ label, value, sub, tone = "neutral", className }: StatTileProps) {
  return (
    <div className={cn("rounded-2xl border border-border bg-surface p-4", className)}>
      <p className="label">{label}</p>
      <p className={cn("tabular mt-2 font-display text-xl font-semibold", toneClass[tone])}>
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}
