import { CreateAgentWizard } from "@/components/agents/wizard/CreateAgentWizard";
import { PageHeader } from "@/components/layout/AppShell";

export default function NewAgentPage() {
  return (
    <>
      <PageHeader title="Create agent" subtitle="Give it a name, set its risk limits, and register it on Solana." />
      <CreateAgentWizard />
    </>
  );
}
