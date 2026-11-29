"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Bot, Download, RefreshCw } from "lucide-react";
import { useAgents } from "@/components/agents/AgentsProvider";
import { StatusBadge } from "@/components/agents/StatusBadge";
import { ExplorerLink } from "@/components/agents/TxLink";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/api/client";
import { inferRiskLevel } from "@/lib/agents/limits";
import type { Agent, ChainAgent } from "@/lib/agents/types";
import { fetchAgentsByOwner, readonlyProgram } from "@/lib/solana/program";

/** Agent accounts this wallet owns on devnet, read straight from the program. */
export function OnchainAgents() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { agents, upsert } = useAgents();
  const { toast } = useToast();
  const program = useMemo(() => readonlyProgram(connection), [connection]);
  const [rows, setRows] = useState<ChainAgent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!publicKey) return;
    setError(null);
    try {
      const list = await fetchAgentsByOwner(program, publicKey);
      setRows(list.sort((a, b) => b.createdAt - a.createdAt));
    } catch {
      setError("Couldn't load agent accounts from Solana devnet.");
    }
  }, [program, publicKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const byAddress = new Map(agents.map((a) => [a.onchainAddress, a]));

  const importAgent = async (c: ChainAgent) => {
    setImporting(c.address);
    try {
      const { agent } = await apiFetch<{ agent: Agent }>("/api/agents", {
        body: { agentIdOnchain: c.agentId, avatar: "orbit", riskLevel: inferRiskLevel(c.limits) },
      });
      upsert(agent);
      toast({ kind: "success", title: `Imported ${agent.name}` });
    } catch (e) {
      toast({ kind: "error", title: "Import failed", description: (e as Error).message });
    } finally {
      setImporting(null);
    }
  };

  if (!publicKey) return null;

  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="On-chain agent accounts"
        action={
          <Button variant="ghost" size="icon" onClick={load} aria-label="Refresh on-chain agents">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />
      {error ? (
        <ErrorState message={error} onRetry={load} className="py-4" />
      ) : rows === null ? (
        <div className="space-y-3">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Bot} title="No agent accounts on-chain" description="Agents you register will appear here." className="py-4" />
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((c) => {
            const inApp = byAddress.get(c.address);
            return (
              <li key={c.address} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.name}</p>
                  <ExplorerLink value={c.address} kind="address" />
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={c.status} />
                  {inApp ? (
                    <Link href={`/agents/${inApp.id}`} className="text-sm text-[#b98aff] hover:underline">
                      Open
                    </Link>
                  ) : (
                    <Button size="sm" variant="secondary" loading={importing === c.address} onClick={() => importAgent(c)}>
                      <Download className="h-3.5 w-3.5" /> Import
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
