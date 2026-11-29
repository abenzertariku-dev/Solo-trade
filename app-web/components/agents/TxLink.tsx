import { ExternalLink } from "lucide-react";
import { explorerAddressUrl, explorerTxUrl } from "@/lib/solana/explorer";
import { shortAddress } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

/** Shortened signature/address that links to Solana Explorer (devnet). */
export function ExplorerLink({
  value,
  kind,
  chars = 6,
  className,
}: {
  value: string;
  kind: "tx" | "address";
  chars?: number;
  className?: string;
}) {
  return (
    <a
      href={kind === "tx" ? explorerTxUrl(value) : explorerAddressUrl(value)}
      target="_blank"
      rel="noreferrer"
      className={cn("tabular inline-flex items-center gap-1 text-[13px] text-[#b98aff] hover:underline", className)}
      title={value}
    >
      {shortAddress(value, chars)}
      <ExternalLink className="h-3 w-3" />
    </a>
  );
}
