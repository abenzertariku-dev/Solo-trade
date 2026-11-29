"use client";

import { useEffect, useRef, useState } from "react";
import { ColorType, createChart, type IChartApi, type UTCTimestamp } from "lightweight-charts";

export const toTime = (ms: number) => Math.floor(ms / 1000) as UTCTimestamp;

/** Creates a dark-themed lightweight-chart in the returned ref'd container and keeps it sized. */
export function useChart(height: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [chart, setChart] = useState<IChartApi | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = createChart(el, {
      height,
      width: el.clientWidth,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8A8A94",
        fontFamily: "var(--font-inter), system-ui, sans-serif",
        fontSize: 11,
        attributionLogo: false,
      },
      grid: { vertLines: { color: "#1B1B20" }, horzLines: { color: "#1B1B20" } },
      rightPriceScale: { borderColor: "#26262C" },
      timeScale: { borderColor: "#26262C", timeVisible: true, secondsVisible: false },
      crosshair: { vertLine: { color: "#3B82F6", labelBackgroundColor: "#1B1B20" }, horzLine: { color: "#3B82F6", labelBackgroundColor: "#1B1B20" } },
      handleScroll: true,
      handleScale: true,
    });
    setChart(c);
    const ro = new ResizeObserver(() => c.applyOptions({ width: el.clientWidth }));
    ro.observe(el);
    return () => {
      ro.disconnect();
      c.remove();
      setChart(null);
    };
  }, [height]);

  return { ref, chart };
}
