import { ConnectButton } from "@/components/wallet/ConnectButton";
import { Logo } from "./Logo";
import { NetworkBadge } from "./NetworkBadge";

/** Mobile + tablet top bar. Desktop shows the network/wallet in the sidebar instead. */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-md lg:hidden">
      <Logo href="/dashboard" className="text-lg md:invisible" />
      <div className="flex items-center gap-2">
        <NetworkBadge />
        <ConnectButton />
      </div>
    </header>
  );
}
