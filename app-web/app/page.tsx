import { Suspense } from "react";
import { FlaskConical, MessageSquareText, ShieldCheck } from "lucide-react";
import { SignInPanel } from "@/components/auth/SignInPanel";
import { Logo } from "@/components/layout/Logo";
import { NetworkBadge } from "@/components/layout/NetworkBadge";
import { Button } from "@/components/ui/Button";

const FEATURES = [
  {
    icon: MessageSquareText,
    title: "Teach in plain English",
    body: "Describe how you trade. Your agent turns it into clear, editable rules.",
  },
  {
    icon: FlaskConical,
    title: "Test with virtual money",
    body: "Backtest on real historical prices and paper trade live with virtual funds.",
  },
  {
    icon: ShieldCheck,
    title: "Rules locked on Solana",
    body: "Ownership, risk limits and a strategy fingerprint live on-chain, with an emergency stop.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full opacity-[0.14] blur-3xl"
        style={{ background: "linear-gradient(135deg,#14F1B5,#3B82F6,#9945FF)" }}
        aria-hidden
      />
      <header className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <NetworkBadge />
      </header>

      <main className="relative mx-auto max-w-6xl px-5 pb-16 pt-10 sm:pt-20">
        <div className="max-w-2xl animate-fade-in">
          <p className="label mb-4">Personal AI trading agents on Solana</p>
          <h1 className="text-4xl font-bold leading-[1.05] sm:text-6xl">
            Teach an AI trader in plain English.{" "}
            <span className="text-brand">Prove it with virtual money.</span> Lock its rules on Solana.
          </h1>
          <p className="mt-5 max-w-xl text-base text-muted sm:text-lg">
            Create an agent, train it in a conversation, and test it on real market data, with no code
            and no real money at risk.
          </p>
          <div className="mt-8">
            <Suspense fallback={<Button disabled>Loading…</Button>}>
              <SignInPanel />
            </Suspense>
          </div>
        </div>

        <ul className="mt-16 grid gap-3 sm:mt-24 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-4 inline-flex rounded-xl border border-border bg-surface-2 p-2.5">
                <Icon className="h-5 w-5 text-brand-1" />
              </div>
              <h2 className="text-base font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ul>

        <p className="mt-12 text-xs text-muted">
          Devnet only. Paper trading and backtesting with virtual funds. Educational project, not financial
          advice.
        </p>
      </main>
    </div>
  );
}
