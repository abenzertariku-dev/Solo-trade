"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { shortAddress } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { useWalletPicker } from "./WalletPicker";

/** Compact wallet chip for the top bar / sidebar. Links to the Wallet page when connected. */
export function ConnectButton({ className }: { className?: string }) {
  const { publicKey, connecting } = useWallet();
  const { openPicker } = useWalletPicker();

  if (publicKey) {
    return (
      <Link
        href="/wallet"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-[13px] font-medium hover:border-brand-2/50",
          className,
        )}
      >
        <span className="h-2 w-2 rounded-full bg-up" aria-hidden />
        <span className="tabular">{shortAddress(publicKey.toBase58())}</span>
      </Link>
    );
  }

  return (
    <Button size="sm" variant="secondary" onClick={openPicker} loading={connecting} className={className}>
      <Wallet className="h-4 w-4" />
      Connect
    </Button>
  );
}
