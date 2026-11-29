# Strategy Schema

A strategy is strict JSON, validated with zod in `app-web/lib/validation/strategy.ts`. It's the only shape the engine runs and the only thing fingerprinted on-chain.

```ts
Strategy = {
  version: number,                       // set by the server on approval
  tokens: ("SOL"|"JUP"|"BONK"|"JTO"|"PYTH"|"RAY")[],   // 1-5, must be allowed on-chain
  timeframe: "1h" | "4h" | "1d",
  entry: { logic: "ALL" | "ANY", conditions: Condition[] },
  exit: { takeProfitPct?, stopLossPct?, trailingStopPct?, conditions?: Condition[] },
  risk: { positionSizePct, maxOpenPositions, maxDailyLossPct },  // clamped to on-chain limits
  filters?: { maxVolatilityPct?, minVolumeUsd? }
}

Condition =
  | { type: "price_change_pct", lookbackBars, op: ">" | "<", value }
  | { type: "rsi", period, op, value }
  | { type: "sma_cross", fast, slow, direction: "above" | "below" }   // fast < slow
  | { type: "price_vs_sma", period, op }
  | { type: "volume_change_pct", lookbackBars, op, value }
  | { type: "volatility_pct", lookbackBars, op, value }
```

## Example

This is the result of *"Never risk more than 2% per trade. Buy SOL when it drops 5% in a day and RSI is under 30. Take profit at 8%, stop loss at 4%."*:

```json
{
  "version": 1,
  "tokens": ["SOL"],
  "timeframe": "1h",
  "entry": {
    "logic": "ALL",
    "conditions": [
      { "type": "price_change_pct", "lookbackBars": 24, "op": "<", "value": -5 },
      { "type": "rsi", "period": 14, "op": "<", "value": 30 }
    ]
  },
  "exit": { "takeProfitPct": 8, "stopLossPct": 4 },
  "risk": { "positionSizePct": 2, "maxOpenPositions": 1, "maxDailyLossPct": 3 }
}
```

## How the AI edits it

The model never writes a whole strategy. Each turn it returns `{ understanding, proposedChanges[], clarifyingQuestion | null }`, using structured outputs plus zod validation, with one retry if validation fails. Each change is `{ action: "add" | "update" | "remove", rule, reason }`, and `rule` is one of:

`entry_condition`, `exit_condition`, `entry_logic`, `take_profit`, `stop_loss`, `trailing_stop`, `position_size`, `max_open_positions`, `max_daily_loss`, `max_volatility`, `min_volume`, `timeframe`, `tokens`.

Changes are applied by a pure function (`lib/strategy/changes.ts`), so each one can be accepted, edited or rejected on its own.

## Safety: clamping in code

`lib/strategy/clamp.ts` runs on the server for every proposal and every save, and in the browser on every edit. It caps `positionSizePct`, `maxDailyLossPct` and `maxOpenPositions` to the agent's on-chain limits, and drops tokens that aren't allowed on-chain. This happens no matter what the AI or the client sends. The Solana program separately enforces the hard ranges: 25% per trade, 20% daily loss, 5 open positions.

## Fingerprint

`hash = SHA-256(canonicalJson(strategy))`. Canonical JSON sorts object keys recursively and drops `undefined`; arrays keep their order. Approval is two-phase:

1. `POST /api/agents/:id/strategies { action: "prepare", strategy }` validates, clamps, assigns `version = max(onchain, approved) + 1`, hashes, and stores a pending version.
2. The owner's wallet sends `update_strategy(hash, version)`. The program rejects any version that isn't greater than the current one.
3. `{ action: "confirm", version, signature }` checks that the transaction touched this agent and that the chain now holds exactly this hash and version, then marks the version approved.

The agent page's **Verify** button re-reads the account from Solana and compares its hash with the latest approved version.
