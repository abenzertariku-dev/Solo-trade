import { TrainingStudio } from "@/components/studio/TrainingStudio";

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TrainingStudio agentId={id} />;
}
