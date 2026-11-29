import Link from "next/link";
import { CandlestickChart, FlaskConical, GraduationCap, Plus } from "lucide-react";
import { DashboardAgents } from "@/components/dashboard/DashboardAgents";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { MarketStrip } from "@/components/market/MarketStrip";
import { PageHeader } from "@/components/layout/AppShell";
import { VirtualFundsBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { getSession } from "@/lib/auth/server";
import { totalVirtualBalance } from "@/lib/db/paper";
import { formatPct, formatSignedUsd, formatUsd, shortAddress } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

const QUICK_ACTIONS = [
  { href: "/agents/new", label: "Create agent", icon: Plus },
  { href: "/studio", label: "Open Studio", icon: GraduationCap },
  { href: "/agents", label: "Run backtest", icon: FlaskConical },
  { href: "/markets", label: "Markets", icon: CandlestickChart },
];

export default async function DashboardPage() {
  const session = await getSession();
  // Latest paper trading session per agent (fast replays and live sessions). Real totals, zero if none yet.
  const balance = session ? await totalVirtualBalance(session.userId).catch(() => ({ total: 0, start: 0, sessions: 0 })) : { total: 0, start: 0, sessions: 0 };
  const pnl = balance.total - balance.start;

  return (
    <>
      <PageHeader title="Home" subtitle={session ? `Signed in as ${shortAddress(session.wallet, 6)}` : undefined} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="relative overflow-hidden">
            <div
              className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-[0.12] blur-3xl"
              style={{ background: "linear-gradient(135deg,#14F1B5,#3B82F6,#9945FF)" }}
              aria-hidden
            />
            <div className="relative">
              <div className="flex items-center justify-between">
                <p className="label">Total virtual balance</p>
                <VirtualFundsBadge />
              </div>
              <p className="tabular mt-3 font-display text-[40px] font-bold leading-none">
                {formatUsd(balance.total)}
              </p>
              {balance.sessions > 0 ? (
                <p className={`tabular mt-2 text-sm font-medium ${pnl >= 0 ? "text-up" : "text-down"}`}>
                  {pnl >= 0 ? "▲" : "▼"} {formatSignedUsd(pnl)} ({formatPct(balance.start ? (pnl / balance.start) * 100 : 0)}) across{" "}
                  {balance.sessions} agent{balance.sessions > 1 ? "s" : ""}&apos; latest paper sessions
                </p>
              ) : (
                <p className="mt-2 text-sm text-muted">No paper trading sessions yet. Run a fast replay from an agent page.</p>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {QUICK_ACTIONS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-2.5 text-center sm:p-4 text-[13px] font-medium transition-colors hover:border-brand-2/40"
              >
                <span className="rounded-xl bg-surface-2 p-2.5">
                  <Icon className="h-5 w-5 text-brand-1" />
                </span>
                {label}
              </Link>
            ))}
          </div>

          <DashboardAgents />
        </div>

        <RecentActivity />
      </div>

      <div className="mt-4">
        <MarketStrip />
      </div>
    </>
  );
}
