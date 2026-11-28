import { Bot } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { VirtualFundsBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { getSession } from "@/lib/auth/server";
import { formatUsd, shortAddress } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  // Agents land in Step 3. Until then the user has no agents, so the total is genuinely zero.
  const totalVirtualBalance = 0;

  return (
    <>
      <PageHeader
        title="Home"
        subtitle={session ? `Signed in as ${shortAddress(session.wallet, 6)}` : undefined}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="relative overflow-hidden lg:col-span-2">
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
              {formatUsd(totalVirtualBalance)}
            </p>
            <p className="mt-2 text-sm text-muted">Across all agents. Create an agent to start.</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="My agents" />
          <EmptyState
            icon={Bot}
            title="No agents yet"
            description="Agents you create will appear here with their status and performance."
            className="py-4"
          />
        </Card>
      </div>
    </>
  );
}
