import { AgentsProvider } from "@/components/agents/AgentsProvider";
import { AppShell } from "@/components/layout/AppShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AgentsProvider>
      <AppShell>{children}</AppShell>
    </AgentsProvider>
  );
}
