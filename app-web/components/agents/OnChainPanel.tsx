"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { CheckCircle2, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { bpsToPct } from "@/lib/agents/limits";
import { symbolForMint } from "@/lib/agents/tokens";
import { EMPTY_STRATEGY_HASH, type Agent, type ChainAgent } from "@/lib/agents/types";
import { verifyAgentAgainstChain, type VerifyResult } from "@/lib/agents/verify";
import { fetchChainAgent, PROGRAM_ID, readonlyProgram } from "@/lib/solana/program";
import { StatusBadge } from "./StatusBadge";
import { ExplorerLink } from "./TxLink";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-sm text-muted">{label}</span>
      <span className="tabular min-w-0 text-right text-sm">{children}</span>
    </div>
  );
}

export function OnChainPanel({
  agent,
  ownerWallet,
  latestStrategyHash,
  lastSlot,
  refreshKey,
}: {
  agent: Agent;
  ownerWallet: string;
  latestStrategyHash: string | null;
  lastSlot: number | null;
  refreshKey: number;
}) {
  const { connection } = useConnection();
  const program = useMemo(() => readonlyProgram(connection), [connection]);
  const [chain, setChain] = useState<ChainAgent | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const c = await fetchChainAgent(program, new PublicKey(agent.onchainAddress));
      setChain(c);
      return c;
    } catch {
      setError("Couldn't read the account from Solana devnet.");
      return undefined;
    }
  }, [program, agent.onchainAddress]);

  useEffect(() => {
    setResult(null);
    void load();
  }, [load, refreshKey]);

  const verify = async () => {
    setVerifying(true);
    const c = await load();
    if (c !== undefined) setResult(verifyAgentAgainstChain(agent, c, ownerWallet, latestStrategyHash));
    setVerifying(false);
  };

  return (
    <Card>
      <CardHeader
        title="On-chain record"
        action={
          <Button size="sm" variant="secondary" onClick={verify} loading={verifying}>
            <ShieldCheck className="h-4 w-4" /> Verify
          </Button>
        }
      />
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} className="py-4" />
      ) : chain === undefined ? (
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      ) : chain === null ? (
        <p className="text-sm text-down">No agent account exists at this address on devnet.</p>
      ) : (
        <div className="divide-y divide-border">
          <Row label="Agent account (PDA)">
            <ExplorerLink value={chain.address} kind="address" />
          </Row>
          <Row label="Owner">
            <ExplorerLink value={chain.owner} kind="address" />
          </Row>
          <Row label="Program">
            <ExplorerLink value={PROGRAM_ID.toBase58()} kind="address" />
          </Row>
          <Row label="Status">
            <StatusBadge status={chain.status} />
          </Row>
          <Row label="Limits">
            {bpsToPct(chain.limits.maxTradeBps)}% / trade · {bpsToPct(chain.limits.maxDailyLossBps)}% / day ·{" "}
            {chain.limits.maxOpenPositions} open
          </Row>
          <Row label="Tokens">{chain.allowedTokens.map(symbolForMint).join(", ")}</Row>
          <Row label="Strategy fingerprint">
            {chain.strategyHash === EMPTY_STRATEGY_HASH ? (
              <span className="text-muted">None yet</span>
            ) : (
              <span title={chain.strategyHash}>
                v{chain.strategyVersion} · {chain.strategyHash.slice(0, 8)}…{chain.strategyHash.slice(-6)}
              </span>
            )}
          </Row>
          <Row label="Last updated">
            {new Date(chain.updatedAt * 1000).toLocaleString()}
            {lastSlot !== null && <span className="text-muted"> · slot {lastSlot.toLocaleString()}</span>}
          </Row>
        </div>
      )}

      {result && (
        <div className="mt-4 space-y-2 rounded-2xl border border-border bg-surface-2/60 p-4 animate-fade-in">
          <p className={result.ok ? "text-sm font-medium text-up" : "text-sm font-medium text-down"}>
            {result.ok ? "App record matches the on-chain account" : "Mismatch between app and chain"}
          </p>
          {result.checks.map((c) => (
            <div key={c.label} className="flex items-start gap-2 text-sm">
              {c.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-up" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-down" />
              )}
              <span>
                <span className="font-medium">{c.label}:</span> <span className="text-muted">{c.detail}</span>
              </span>
            </div>
          ))}
          {!result.ok && (
            <Button size="sm" variant="ghost" onClick={() => void load()} className="mt-1">
              <RefreshCw className="h-3.5 w-3.5" /> Reload chain data
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
