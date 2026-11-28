import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** Text wordmark until public/logo.png is provided. */
export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn("font-display text-xl font-bold tracking-tight", className)}
      aria-label="Solo Trade home"
    >
      <span className="text-text">solo</span>
      <span className="text-brand">Trade</span>
    </Link>
  );
}
