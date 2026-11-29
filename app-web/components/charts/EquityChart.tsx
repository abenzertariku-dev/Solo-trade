"use client";

import { useEffect } from "react";
import { LineSeries } from "lightweight-charts";
import { toTime, useChart } from "./useChart";

export interface EquityLine {
  name: string;
  color: string;
  points: { t: number; v: number }[];
  dashed?: boolean;
}

export function EquityChart({ lines, height = 280 }: { lines: EquityLine[]; height?: number }) {
  const { ref, chart } = useChart(height);

  useEffect(() => {
    if (!chart) return;
    const series = lines.map((l) => {
      const s = chart.addSeries(LineSeries, {
        color: l.color,
        lineWidth: 2,
        lineStyle: l.dashed ? 2 : 0,
        priceLineVisible: false,
        lastValueVisible: true,
        title: l.name,
        priceFormat: { type: "price", precision: 0, minMove: 1 },
      });
      s.setData(l.points.map((p) => ({ time: toTime(p.t), value: p.v })));
      return s;
    });
    chart.timeScale().fitContent();
    return () => series.forEach((s) => chart.removeSeries(s));
  }, [chart, lines]);

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-3 text-xs text-muted">
        {lines.map((l) => (
          <span key={l.name} className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded" style={{ background: l.color }} /> {l.name}
          </span>
        ))}
      </div>
      <div ref={ref} className="w-full" />
    </div>
  );
}
