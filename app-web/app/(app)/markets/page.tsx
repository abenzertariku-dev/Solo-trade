import { Suspense } from "react";
import { MarketsView } from "@/components/market/MarketsView";
import { Skeleton } from "@/components/ui/Skeleton";

export default function MarketsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <MarketsView />
    </Suspense>
  );
}
