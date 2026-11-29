import { cn } from "@/lib/utils/cn";

export function TokenIcon({ symbol, image, size = 32, className }: { symbol: string; image: string | null; size?: number; className?: string }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- remote token logos from CoinGecko
    return <img src={image} alt="" width={size} height={size} className={cn("shrink-0 rounded-full", className)} />;
  }
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold text-muted", className)}
      style={{ width: size, height: size }}
    >
      {symbol.slice(0, 3)}
    </span>
  );
}

export function ChangePct({ value, className }: { value: number | null; className?: string }) {
  if (value === null || !Number.isFinite(value)) return <span className={cn("text-muted", className)}>—</span>;
  const up = value >= 0;
  return (
    <span className={cn("tabular font-medium", up ? "text-up" : "text-down", className)}>
      {up ? "▲ +" : "▼ −"}
      {Math.abs(value).toFixed(2)}%
    </span>
  );
}
