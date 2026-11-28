import { Badge } from "@/components/ui/Badge";
import { NETWORK_LABEL } from "@/lib/solana/config";

export function NetworkBadge() {
  return (
    <Badge tone="accent" dot>
      {NETWORK_LABEL}
    </Badge>
  );
}
