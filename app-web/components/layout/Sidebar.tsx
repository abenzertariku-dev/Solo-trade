"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { EmergencyStopAll } from "@/components/agents/EmergencyStopAll";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { Logo } from "./Logo";
import { NetworkBadge } from "./NetworkBadge";
import { NAV_ITEMS, isActive } from "./nav";

/** Desktop: full sidebar. Tablet (md): icon-only rail. Hidden on mobile. */
export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-bg md:flex md:w-[72px] lg:w-60">
      <div className="flex h-16 items-center px-5">
        <Logo href="/dashboard" className="hidden lg:inline" />
        <Link
          href="/dashboard"
          className="bg-brand mx-auto block h-8 w-8 rounded-lg lg:hidden"
          aria-label="Solo Trade home"
        />
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              className={cn(
                "relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors md:justify-center lg:justify-start",
                active ? "bg-surface text-text" : "text-muted hover:bg-surface hover:text-text",
              )}
            >
              {active && (
                <span className="bg-brand absolute left-0 top-2 h-7 w-1 rounded-r-full" aria-hidden />
              )}
              <Icon className="h-5 w-5 shrink-0" />
              <span className="md:hidden lg:inline">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-border p-4 md:hidden lg:block">
        <NetworkBadge />
        <ConnectButton className="w-full justify-center" />
        <EmergencyStopAll />
      </div>
    </aside>
  );
}
