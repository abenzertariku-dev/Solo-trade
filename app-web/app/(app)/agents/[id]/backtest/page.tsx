import { BacktestView } from "@/components/backtest/BacktestView";

export default async function BacktestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ id }, { token }] = await Promise.all([params, searchParams]);
  return <BacktestView agentId={id} initialToken={token} />;
}
