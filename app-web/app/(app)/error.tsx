"use client";

import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/States";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <Card>
      <ErrorState
        message={error.message.startsWith("Server is not configured") ? error.message : "Something went wrong loading this page."}
        onRetry={reset}
      />
    </Card>
  );
}
