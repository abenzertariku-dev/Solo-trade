"use client";

import { OctagonX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export function EmergencyStopDialog({
  open,
  onClose,
  onConfirm,
  loading,
  count = 1,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
  count?: number;
}) {
  const plural = count > 1;
  return (
    <Dialog
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={plural ? `Emergency stop ${count} agents?` : "Emergency stop this agent?"}
      description="This is recorded on Solana and signed by your wallet."
    >
      <ul className="mb-5 space-y-2 text-sm text-muted">
        <li>• Status becomes <span className="text-down">Stopped</span> on-chain immediately.</li>
        <li>• A stopped agent can&apos;t resume, change limits or be evaluated.</li>
        <li>• Only approving a new strategy version moves it back to Training.</li>
      </ul>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={loading} className="bg-down/10">
          <OctagonX className="h-4 w-4" /> {plural ? "Stop all" : "Emergency stop"}
        </Button>
      </div>
    </Dialog>
  );
}
