import { AgentDetailView } from "@/components/agents/AgentDetailView";

export default async function AgentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AgentDetailView id={id} />;
}
