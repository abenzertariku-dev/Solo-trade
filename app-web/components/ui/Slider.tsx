"use client";

import { cn } from "@/lib/utils/cn";

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  className?: string;
}

export function Slider({ label, value, min, max, step = 1, onChange, format, className }: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        <span className="tabular font-display text-sm font-semibold">
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full accent-brand-2"
        style={{
          background: `linear-gradient(90deg, #14F1B5 0%, #3B82F6 ${pct / 2}%, #9945FF ${pct}%, #1B1B20 ${pct}%)`,
        }}
      />
    </div>
  );
}
