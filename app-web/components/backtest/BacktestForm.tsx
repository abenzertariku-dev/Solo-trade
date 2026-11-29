"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import type { StrategyVersion } from "@/lib/db/strategies";
import type { RunRequest } from "./useBacktests";

const field = "h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm focus:border-brand-2/60 focus:outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

export function BacktestForm({
  tokens,
  versions,
  initialToken,
  running,
  onRun,
}: {
  tokens: string[];
  versions: StrategyVersion[];
  initialToken?: string;
  running: boolean;
  onRun: (req: RunRequest) => void;
}) {
  const latest = versions[0];
  const [token, setToken] = useState(initialToken && tokens.includes(initialToken) ? initialToken : tokens[0]);
  const [days, setDays] = useState<"30" | "90" | "365">("90");
  const [version, setVersion] = useState(latest.version);
  const strategyTf = versions.find((v) => v.version === version)?.strategy.timeframe ?? "1h";
  const [timeframe, setTimeframe] = useState<string>("");
  const [initialBalance, setInitialBalance] = useState(10_000);
  const [feePct, setFeePct] = useState(0.1);
  const [slippagePct, setSlippagePct] = useState(0.05);

  const submit = () =>
    onRun({
      token,
      days: Number(days) as 30 | 90 | 365,
      initialBalance,
      feePct,
      slippagePct,
      version,
      ...(timeframe ? { timeframe } : {}),
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Field label="Token">
          <select className={field} value={token} onChange={(e) => setToken(e.target.value)}>
            {tokens.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Strategy version">
          <select className={field} value={version} onChange={(e) => setVersion(Number(e.target.value))}>
            {versions.map((v, i) => (
              <option key={v.version} value={v.version}>
                v{v.version}
                {i === 0 ? " (latest)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Timeframe">
          <select className={field} value={timeframe} onChange={(e) => setTimeframe(e.target.value)}>
            <option value="">Strategy default ({strategyTf})</option>
            <option value="1h">1h</option>
            <option value="4h">4h</option>
            <option value="1d">1d</option>
          </select>
        </Field>
        <Field label="Date range">
          <Tabs
            className="w-full"
            value={days}
            onChange={setDays}
            items={[
              { value: "30", label: "30d" },
              { value: "90", label: "90d" },
              { value: "365", label: "1y" },
            ]}
          />
        </Field>
        <Field label="Virtual balance ($)">
          <input className={field} type="number" min={100} step={1000} value={initialBalance} onChange={(e) => setInitialBalance(Number(e.target.value))} />
        </Field>
        <Field label="Fee per fill (%)">
          <input className={field} type="number" min={0} max={2} step={0.01} value={feePct} onChange={(e) => setFeePct(Number(e.target.value))} />
        </Field>
        <Field label="Slippage (%)">
          <input className={field} type="number" min={0} max={2} step={0.01} value={slippagePct} onChange={(e) => setSlippagePct(Number(e.target.value))} />
        </Field>
        <div className="flex items-end">
          <Button className="w-full" onClick={submit} loading={running}>
            <Play className="h-4 w-4" /> Run backtest
          </Button>
        </div>
      </div>
      {timeframe && timeframe !== strategyTf && (
        <p className="text-xs text-warn">
          Lookbacks are counted in bars, so running a {strategyTf} strategy on {timeframe} candles changes their meaning.
        </p>
      )}
    </div>
  );
}
