"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { ExternalLink } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";

interface PickerApi {
  openPicker: () => void;
}

const PickerContext = createContext<PickerApi | null>(null);

export function WalletPickerProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { wallets, select } = useWallet();
  const close = useCallback(() => setOpen(false), []);
  const api = useMemo(() => ({ openPicker: () => setOpen(true) }), []);

  const choose = (name: WalletName) => {
    // autoConnect on the provider connects as soon as a wallet is selected.
    select(name);
    setOpen(false);
  };

  return (
    <PickerContext.Provider value={api}>
      {children}
      <Dialog
        open={open}
        onClose={close}
        title="Connect a wallet"
        description="Solo Trade runs on Solana devnet. Switch your wallet to devnet first."
      >
        <ul className="space-y-2">
          {wallets.map(({ adapter, readyState }) => {
            const installed =
              readyState === WalletReadyState.Installed || readyState === WalletReadyState.Loadable;
            const content = (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- wallet icons are data URIs */}
                <img src={adapter.icon} alt="" width={28} height={28} className="rounded-lg" />
                <span className="flex-1 text-left text-sm font-medium">{adapter.name}</span>
                {installed ? (
                  <span className="text-xs text-up">Detected</span>
                ) : (
                  <span className="flex items-center gap-1 text-xs text-muted">
                    Install <ExternalLink className="h-3 w-3" />
                  </span>
                )}
              </>
            );
            const cls =
              "flex h-14 w-full items-center gap-3 rounded-xl border border-border bg-surface-2 px-4 transition-colors hover:border-brand-2/50";
            return (
              <li key={adapter.name}>
                {installed ? (
                  <button type="button" className={cls} onClick={() => choose(adapter.name)}>
                    {content}
                  </button>
                ) : (
                  <a href={adapter.url} target="_blank" rel="noreferrer" className={cls}>
                    {content}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </Dialog>
    </PickerContext.Provider>
  );
}

export function useWalletPicker(): PickerApi {
  const ctx = useContext(PickerContext);
  if (!ctx) throw new Error("useWalletPicker must be used inside <WalletPickerProvider>");
  return ctx;
}
