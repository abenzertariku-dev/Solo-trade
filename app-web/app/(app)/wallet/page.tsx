import { PageHeader } from "@/components/layout/AppShell";
import { WalletPanel } from "@/components/wallet/WalletPanel";

export default function WalletPage() {
  return (
    <>
      <PageHeader title="Wallet" subtitle="Your devnet wallet and session." />
      <WalletPanel />
    </>
  );
}
