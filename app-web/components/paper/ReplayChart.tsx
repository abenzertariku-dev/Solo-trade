"use client";

import { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  createSeriesMarkers,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import { toTime, useChart } from "@/components/charts/useChart";
import type { TradeMarker } from "@/components/charts/PriceChart";
import type { Candle } from "@/lib/market/types";

/** Candle chart that grows bar by bar (series.update) so the replay animates smoothly. */
export function ReplayChart({ candles, markers, height = 320 }: { candles: Candle[]; markers: TradeMarker[]; height?: number }) {
  const { ref, chart } = useChart(height);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const plugin = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const shown = useRef(0);

  useEffect(() => {
    if (!chart) return;
    const last = candles.at(-1)?.c ?? 1;
    const precision = last >= 100 ? 2 : last >= 1 ? 3 : last >= 0.01 ? 5 : 8;
    const s = chart.addSeries(CandlestickSeries, {
      upColor: "#1FE39A",
      downColor: "#FF4D67",
      borderVisible: false,
      wickUpColor: "#1FE39A",
      wickDownColor: "#FF4D67",
      priceFormat: { type: "price", precision, minMove: 1 / 10 ** precision },
    });
    series.current = s;
    plugin.current = createSeriesMarkers(s, []);
    shown.current = 0;
    return () => {
      plugin.current?.detach();
      chart.removeSeries(s);
      series.current = null;
      plugin.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- series is created once per chart
  }, [chart]);

  useEffect(() => {
    const s = series.current;
    if (!s || !chart) return;
    const toBar = (c: Candle) => ({ time: toTime(c.t), open: c.o, high: c.h, low: c.l, close: c.c });
    if (candles.length === shown.current + 1 && shown.current > 0) s.update(toBar(candles[candles.length - 1]));
    else {
      const last = candles.at(-1)?.c;
      if (last) {
        const precision = last >= 100 ? 2 : last >= 1 ? 3 : last >= 0.01 ? 5 : 8;
        s.applyOptions({ priceFormat: { type: "price", precision, minMove: 1 / 10 ** precision } });
      }
      s.setData(candles.map(toBar));
      chart.timeScale().fitContent();
    }
    shown.current = candles.length;
    if (candles.length % 12 === 0) chart.timeScale().fitContent();
  }, [candles, chart]);

  useEffect(() => {
    const m: SeriesMarker<Time>[] = [...markers]
      .sort((a, b) => a.t - b.t)
      .map((x) =>
        x.side === "buy"
          ? { time: toTime(x.t), position: "belowBar", color: "#3B82F6", shape: "arrowUp", text: x.text ?? "Buy" }
          : { time: toTime(x.t), position: "aboveBar", color: x.win ? "#1FE39A" : "#FF4D67", shape: "arrowDown", text: x.text ?? "Sell" },
      );
    plugin.current?.setMarkers(m);
  }, [markers]);

  return <div ref={ref} className="w-full" />;
}
