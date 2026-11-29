/**
 * Indicator series. Every function returns an array aligned with the input,
 * with NaN where there isn't enough history yet. Value at index i uses data up to i only.
 */

export function sma(values: number[], period: number): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values: number[], period: number): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** RSI with Wilder's smoothing. First value at index `period`. */
export function rsi(closes: number[], period: number): number[] {
  const out = new Array<number>(closes.length).fill(NaN);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  const value = () => (avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss));
  out[period] = value();
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = value();
  }
  return out;
}

/** % change vs `lookback` bars ago: (v[i] / v[i-n] - 1) * 100. */
export function pctChange(values: number[], lookback: number): number[] {
  return values.map((v, i) => (i >= lookback && values[i - lookback] !== 0 ? (v / values[i - lookback] - 1) * 100 : NaN));
}

/** Population stdev of bar-to-bar % returns over the last `lookback` returns, in %. */
export function volatility(closes: number[], lookback: number): number[] {
  const out = new Array<number>(closes.length).fill(NaN);
  const rets = closes.map((c, i) => (i === 0 ? NaN : (c / closes[i - 1] - 1) * 100));
  for (let i = lookback; i < closes.length; i++) {
    const w = rets.slice(i - lookback + 1, i + 1);
    const mean = w.reduce((a, b) => a + b, 0) / lookback;
    out[i] = Math.sqrt(w.reduce((a, b) => a + (b - mean) ** 2, 0) / lookback);
  }
  return out;
}
