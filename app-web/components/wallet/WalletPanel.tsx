"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Copy, Droplets, ExternalLink, LogOut, RefreshCw, Wallet } from "lucide-react";
import { useSession } from "@/components/auth/SessionProvider";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { DEVNET_FAUCET_URL, explorerAddressUrl } from "@/lib/solana/explorer";
import { NETWORK_LABEL } from "@/lib/solana/config";
import { formatSol } from "@/lib/utils/format";
import { OnchainAgents } from "./OnchainAgents";
import { useWalletPicker } from "./WalletPicker";

export function WalletPanel() {
  const router = useRouter();
  const { connection } = useConnection();
  const { publicKey, disconnect } = useWallet();
  const { openPicker } = useWalletPicker();
  const { signOut } = useSession();
  const { toast } = useToast();
  const [lamports, setLamports] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadBalance = useCallback(async () => {
    if (!publicKey) return;
    setLoading(true);
    setError(null);
    try {
      setLamports(await connection.getBalance(publicKey, "confirmed"));
    } catch {
      setError("Could not load the balance from the Solana RPC.");
    } finally {
      setLoading(false);
    }
  }, [connection, publicKey]);

  useEffect(() => {
    void loadBalance();
  }, [loadBalance]);

  if (!publicKey) {
    return (
      <Card>
        <EmptyState
          icon={Wallet}
          title="No wallet connected"
          description="Reconnect the wallet you signed in with."
          action={<Button onClick={openPicker}>Connect wallet</Button>}
        />
      </Card>
    );
  }

  const address = publicKey.toBase58();

  const copy = async () => {
    await navigator.clipboard.writeText(address);
    toast({ kind: "success", title: "Address copied" });
  };

  const logout = async () => {
    await signOut();
    await disconnect();
    router.push("/");
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Connected wallet" />
        <p className="label">Address</p>
        <div className="mt-1.5 flex items-center gap-2">
          <code className="tabular min-w-0 flex-1 break-all rounded-xl bg-surface-2 px-3 py-2.5 text-[13px]">
            {address}
          </code>
          <Button variant="secondary" size="icon" onClick={copy} aria-label="Copy address">
            <Copy className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={explorerAddressUrl(address)}
            target="_blank"
            rel="noreferrer"
            className={buttonClass("secondary", "sm")}
          >
            View on Explorer <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <Button variant="danger" size="sm" onClick={logout}>
            <LogOut className="h-4 w-4" /> Disconnect &amp; sign out
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`${NETWORK_LABEL} SOL balance`}
          action={
            <Button variant="ghost" size="icon" onClick={loadBalance} aria-label="Refresh balance">
              <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            </Button>
          }
        />
        {error ? (
          <ErrorState message={error} onRetry={loadBalance} className="py-4" />
        ) : lamports === null ? (
          <Skeleton className="h-10 w-40" />
        ) : (
          <p className="tabular font-display text-4xl font-bold">
            {formatSol(lamports)} <span className="text-lg text-muted">SOL</span>
          </p>
        )}
        <p className="mt-2 text-sm text-muted">
          Devnet SOL has no value. You need a little to pay for on-chain agent transactions.
        </p>
        <a
          href={DEVNET_FAUCET_URL}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("secondary", "sm", "mt-4")}
        >
          <Droplets className="h-4 w-4" /> Get devnet SOL
        </a>
      </Card>

      <OnchainAgents />
    </div>
  );
}
