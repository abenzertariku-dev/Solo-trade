"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { CheckCircle2, Fingerprint, Loader2, RotateCcw, ShieldCheck, XCircle } from "lucide-react";
import { ExplorerLink } from "@/components/agents/TxLink";
import { Button } from "@/components/ui/Button";
import { useWalletPicker } from "@/components/wallet/WalletPicker";
import { fetchChainAgent, readonlyProgram } from "@/lib/solana/program";
import { approvalIssues } from "@/lib/validation/strategy";
import type { StudioApi } from "./useStudio";

const PHASE_TEXT = {
  preparing: "Validating and hashing the strategy…",
  signing: "Approve the update in your wallet…",
  confirming: "Confirming the fingerprint on Solana…",
} as const;

/** After approval, read the chain directly and compare the stored hash. */
function useChainMatch(address: string | undefined, hash: string | undefined, active: boolean) {
  const { connection } = useConnection();
  const program = useMemo(() => readonlyProgram(connection), [connection]);
  const [match, setMatch] = useState<boolean | null>(null);
  useEffect(() => {
    if (!active || !address || !hash) return setMatch(null);
    let cancelled = false;
    fetchChainAgent(program, new PublicKey(address))
      .then((c) => !cancelled && setMatch(c?.strategyHash === hash))
      .catch(() => !cancelled && setMatch(false));
    return () => {
      cancelled = true;
    };
  }, [program, address, hash, active]);
  return match;
}

export function ApproveBar({ studio }: { studio: StudioApi }) {
  const { draft, dirty, approve, agent, base, txReady } = studio;
  const { openPicker } = useWalletPicker();
  const match = useChainMatch(agent?.onchainAddress, approve.hash, approve.phase === "done");
  if (!draft || !agent || !base) return null;

  const issues = approvalIssues(draft);
  const busy = approve.phase === "preparing" || approve.phase === "signing" || approve.phase === "confirming";
  const nextVersion = base.version + 1;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface-2/50 p-4">
      {approve.phase === "done" && approve.signature ? (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-up">
            <CheckCircle2 className="h-4 w-4" /> Version {approve.version} saved and fingerprinted on-chain
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
            <Fingerprint className="h-3.5 w-3.5" />
            <span className="tabular">SHA-256 {approve.hash?.slice(0, 10)}…{approve.hash?.slice(-6)}</span>
            <span>·</span>
            <ExplorerLink value={approve.signature} kind="tx" />
          </p>
          <p className="flex items-center gap-2 text-sm">
            {match === null ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-muted" /> Reading the agent account from Solana…
              </>
            ) : match ? (
              <>
                <ShieldCheck className="h-4 w-4 text-up" /> Strategy matches on-chain fingerprint
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 text-down" /> On-chain hash doesn&apos;t match yet. Use Verify on the agent page.
              </>
            )}
          </p>
        </motion.div>
      ) : busy ? (
        <p className="flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-brand-2" />
          {PHASE_TEXT[approve.phase as keyof typeof PHASE_TEXT]}
          {approve.signature && <ExplorerLink value={approve.signature} kind="tx" chars={4} />}
        </p>
      ) : (
        <>
          {approve.phase === "error" && <p className="text-sm text-down">{approve.error}</p>}
          {issues.length > 0 ? (
            <ul className="space-y-1 text-xs text-muted">
              {issues.map((i) => (
                <li key={i}>• {i}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted">
              {dirty
                ? `Saves version ${nextVersion}, then writes its SHA-256 fingerprint to your agent's account on Solana.`
                : base.version > 0
                  ? `Version ${base.version} is live on-chain. Make a change to create a new version.`
                  : "Build your rules, then approve to lock them on-chain."}
            </p>
          )}
        </>
      )}

      {approve.phase !== "done" && (
        <div className="flex flex-wrap gap-2">
          {txReady ? (
            <Button onClick={() => void studio.approveDraft()} disabled={!dirty || issues.length > 0 || busy} loading={busy}>
              <ShieldCheck className="h-4 w-4" /> Approve &amp; Save Version {nextVersion}
            </Button>
          ) : (
            <Button onClick={openPicker}>Connect wallet to approve</Button>
          )}
          {dirty && !busy && (
            <Button variant="ghost" onClick={studio.resetDraft}>
              <RotateCcw className="h-4 w-4" /> Discard changes
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
