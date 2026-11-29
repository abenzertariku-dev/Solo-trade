import type { Condition, Timeframe } from "@/lib/validation/strategy";
import type { Rule } from "./changes";

const TF_HOURS: Record<Timeframe, number> = { "1h": 1, "4h": 4, "1d": 24 };

/** "24 bars" on 1h -> "24h"; 168 -> "7 days"; 6 bars on 4h -> "1 day". */
export function describeWindow(bars: number, tf: Timeframe): string {
  const hours = bars * TF_HOURS[tf];
  if (hours % 24 === 0) {
    const days = hours / 24;
    return days === 1 ? "1 day" : `${days} days`;
  }
  return `${hours}h`;
}

const num = (n: number) => Number(n.toFixed(2)).toString();

export function describeCondition(c: Condition, tf: Timeframe): string {
  switch (c.type) {
    case "price_change_pct": {
      const w = describeWindow(c.lookbackBars, tf);
      if (c.op === "<" && c.value < 0) return `Price drops more than ${num(-c.value)}% in ${w}`;
      if (c.op === ">" && c.value > 0) return `Price rises more than ${num(c.value)}% in ${w}`;
      return `Price change over ${w} is ${c.op === "<" ? "below" : "above"} ${num(c.value)}%`;
    }
    case "rsi":
      return `RSI(${c.period}) is ${c.op === "<" ? "below" : "above"} ${num(c.value)}`;
    case "sma_cross":
      return `SMA(${c.fast}) crosses ${c.direction} SMA(${c.slow})`;
    case "price_vs_sma":
      return `Price is ${c.op === "<" ? "below" : "above"} SMA(${c.period})`;
    case "volume_change_pct": {
      const w = describeWindow(c.lookbackBars, tf);
      if (c.op === ">" && c.value > 0) return `Volume is up more than ${num(c.value)}% vs ${w} ago`;
      if (c.op === "<" && c.value < 0) return `Volume is down more than ${num(-c.value)}% vs ${w} ago`;
      return `Volume change vs ${w} ago is ${c.op === "<" ? "below" : "above"} ${num(c.value)}%`;
    }
    case "volatility_pct":
      return `Volatility over ${describeWindow(c.lookbackBars, tf)} is ${c.op === "<" ? "below" : "above"} ${num(c.value)}%`;
  }
}

const usd = (n: number) =>
  n >= 1e9 ? `$${num(n / 1e9)}B` : n >= 1e6 ? `$${num(n / 1e6)}M` : n >= 1e3 ? `$${num(n / 1e3)}K` : `$${num(n)}`;

export const RULE_TITLES: Record<Rule["kind"], string> = {
  entry_condition: "Entry",
  exit_condition: "Exit signal",
  entry_logic: "Entry logic",
  take_profit: "Take profit",
  stop_loss: "Stop loss",
  trailing_stop: "Trailing stop",
  position_size: "Position size",
  max_open_positions: "Open positions",
  max_daily_loss: "Daily loss limit",
  max_volatility: "Volatility filter",
  min_volume: "Volume filter",
  timeframe: "Timeframe",
  tokens: "Tokens",
};

/** One plain-English sentence for a rule card. */
export function describeRule(rule: Rule, tf: Timeframe): string {
  switch (rule.kind) {
    case "entry_condition":
      return `Buy when ${lower(describeCondition(rule.condition, tf))}`;
    case "exit_condition":
      return `Sell when ${lower(describeCondition(rule.condition, tf))}`;
    case "entry_logic":
      return rule.logic === "ALL" ? "Buy only when ALL entry rules match" : "Buy when ANY entry rule matches";
    case "take_profit":
      return `Take profit at +${num(rule.pct)}%`;
    case "stop_loss":
      return `Stop loss at −${num(rule.pct)}%`;
    case "trailing_stop":
      return `Trailing stop ${num(rule.pct)}% below the high`;
    case "position_size":
      return `Risk at most ${num(rule.pct)}% of the portfolio per trade`;
    case "max_open_positions":
      return `At most ${rule.count} open position${rule.count > 1 ? "s" : ""} at once`;
    case "max_daily_loss":
      return `Stop trading for the day after a ${num(rule.pct)}% loss`;
    case "max_volatility":
      return `Skip new entries when volatility is above ${num(rule.pct)}%`;
    case "min_volume":
      return `Skip new entries when volume is below ${usd(rule.usd)}`;
    case "timeframe":
      return `Runs on ${rule.timeframe} candles`;
    case "tokens":
      return `Trades ${rule.tokens.join(", ")}`;
  }
}

/** Lower-cases the first letter unless it starts an acronym (RSI, SMA). */
const lower = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
