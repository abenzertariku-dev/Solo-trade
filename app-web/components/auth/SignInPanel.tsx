"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { ArrowRight, PenLine, Wallet } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { useWalletPicker } from "@/components/wallet/WalletPicker";
import { shortAddress } from "@/lib/utils/format";
import { useSession } from "./SessionProvider";

function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

/** Landing CTA: connect wallet → sign nonce message → redirect to the app. */
export function SignInPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const { publicKey, connecting, disconnect } = useWallet();
  const { openPicker } = useWalletPicker();
  const { session, status, error, signingIn, signIn } = useSession();
  const prompted = useRef<string | null>(null);
  const next = safeNext(params.get("next"));

  const runSignIn = async () => {
    if (await signIn()) router.push(next);
  };

  // Prompt for the signature once per newly connected wallet.
  useEffect(() => {
    if (!publicKey || status !== "signed-out" || signingIn) return;
    const key = publicKey.toBase58();
    if (prompted.current === key) return;
    prompted.current = key;
    void signIn().then((ok) => ok && router.push(next));
  }, [publicKey, status, signingIn, signIn, router, next]);

  if (status === "loading") {
    return <Button disabled className="w-full sm:w-auto">Loading…</Button>;
  }

  if (session && status === "signed-in") {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link href={next} className={buttonClass("primary", "md", "w-full sm:w-auto")}>
          Open dashboard <ArrowRight className="h-4 w-4" />
        </Link>
        <span className="text-sm text-muted">Signed in as {shortAddress(session.wallet)}</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!publicKey ? (
        <Button onClick={openPicker} loading={connecting} className="w-full sm:w-auto">
          <Wallet className="h-4 w-4" /> Connect Wallet
        </Button>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={runSignIn} loading={signingIn} className="w-full sm:w-auto">
            <PenLine className="h-4 w-4" /> Sign in as {shortAddress(publicKey.toBase58())}
          </Button>
          <Button variant="ghost" onClick={() => void disconnect()}>
            Use another wallet
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-down">{error}</p>}
      <p className="text-xs text-muted">Signing a message is free and never moves funds.</p>
    </div>
  );
}
