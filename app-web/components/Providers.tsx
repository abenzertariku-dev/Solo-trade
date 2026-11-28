"use client";

import { WalletProvider } from "@/components/wallet/WalletProvider";
import { WalletPickerProvider } from "@/components/wallet/WalletPicker";
import { SessionProvider } from "@/components/auth/SessionProvider";
import { ToastProvider } from "@/components/ui/Toast";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <WalletProvider>
      <SessionProvider>
        <ToastProvider>
          <WalletPickerProvider>{children}</WalletPickerProvider>
        </ToastProvider>
      </SessionProvider>
    </WalletProvider>
  );
}
