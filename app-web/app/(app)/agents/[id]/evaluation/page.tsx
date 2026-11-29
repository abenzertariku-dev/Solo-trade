import { EvaluationView } from "@/components/evaluation/EvaluationView";

export default async function EvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EvaluationView agentId={id} />;
}
