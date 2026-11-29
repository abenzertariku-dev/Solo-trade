"use client";

import { useEffect } from "react";
import { CandlestickSeries, createSeriesMarkers, type SeriesMarker, type UTCTimestamp } from "lightweight-charts";
import type { Candle } from "@/lib/market/types";
import { toTime, useChart } from "./useChart";

export interface TradeMarker {
  t: number;
  side: "buy" | "sell";
  text?: string;
  win?: boolean;
}

function precisionFor(price: number) {
  if (price >= 100) return 2;
  if (price >= 1) return 3;
  if (price >= 0.01) return 5;
  return 8;
}

export function PriceChart({ candles, markers = [], height = 320 }: { candles: Candle[]; markers?: TradeMarker[]; height?: number }) {
  const { ref, chart } = useChart(height);

  useEffect(() => {
    if (!chart || candles.length === 0) return;
    const precision = precisionFor(candles[candles.length - 1].c);
    const s = chart.addSeries(CandlestickSeries, {
      upColor: "#1FE39A",
      downColor: "#FF4D67",
      borderVisible: false,
      wickUpColor: "#1FE39A",
      wickDownColor: "#FF4D67",
      priceFormat: { type: "price", precision, minMove: 1 / 10 ** precision },
    });
    s.setData(candles.map((c) => ({ time: toTime(c.t), open: c.o, high: c.h, low: c.l, close: c.c })));
    const m: SeriesMarker<UTCTimestamp>[] = [...markers]
      .sort((a, b) => a.t - b.t)
      .map((x) =>
        x.side === "buy"
          ? { time: toTime(x.t), position: "belowBar", color: "#3B82F6", shape: "arrowUp", text: x.text ?? "Buy" }
          : { time: toTime(x.t), position: "aboveBar", color: x.win ? "#1FE39A" : "#FF4D67", shape: "arrowDown", text: x.text ?? "Sell" },
      );
    const plugin = createSeriesMarkers(s, m);
    chart.timeScale().fitContent();
    return () => {
      plugin.detach();
      chart.removeSeries(s);
    };
  }, [chart, candles, markers]);

  return <div ref={ref} className="w-full" />;
}
