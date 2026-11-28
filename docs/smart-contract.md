# Smart Contract: `solo_trade`

An Anchor program on Solana devnet. It stores, for each AI trading agent: who owns it, its risk limits, its strategy fingerprint, its evaluation record and its status. Everything else (AI, market data, simulation) runs off-chain.

## Deployment (Solana devnet)

| | |
|---|---|
| Program ID | [`2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt`](https://explorer.solana.com/address/2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt?cluster=devnet) |
| Deploy transaction | [`B567G2X4cc7pbQbBf2rahUzNHLro1ifShp6mcZTKRLPENhTcYDBqKmcb58WjS2iuggcpHpyZEu4xQfpnUGgXX5k`](https://explorer.solana.com/tx/B567G2X4cc7pbQbBf2rahUzNHLro1ifShp6mcZTKRLPENhTcYDBqKmcb58WjS2iuggcpHpyZEu4xQfpnUGgXX5k?cluster=devnet) (slot 527387783) |
| ProgramData | `ATHRtpcouZKFTkQ5b1eYFMgKWsTfEWHhEaP6mb7tBK5T` |
| IDL metadata account | `GUvbBjMfE8WchRPhn94wveT5V3Vy51wB36HXDVUz3JfF` |
| Upgrade authority | `FaBSF6z7No6HCuXvX4ReVKtmi7JK5bnUeLddLh6XnPmT` |
| Toolchain | Anchor 1.1.2, Solana CLI 3.1.10 (Agave), Rust 1.89.0 |

### Verify it yourself

```bash
solana program show 2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt --url devnet
anchor idl fetch 2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt --provider.cluster devnet
```

## Account: `Agent`

PDA seeds: `["agent", owner, agent_id.to_le_bytes()]` (`agent_id` is a `u64` the client chooses, unique per owner).

| Field | Type | Notes |
|---|---|---|
| `owner` | `Pubkey` | Only the owner can sign updates |
| `agent_id` | `u64` | Per-owner id |
| `name` | `String` | 1–32 bytes |
| `status` | `AgentStatus` | `Training`, `Eligible`, `Paused`, `Stopped` |
| `max_trade_bps` | `u16` | 1..=2500 (max 25% per trade) |
| `max_daily_loss_bps` | `u16` | 1..=2000 (max 20%) |
| `max_open_positions` | `u8` | 1..=5 |
| `allowed_tokens` | `Vec<Pubkey>` | 1–5 token mints (SOL = wrapped SOL mint) |
| `strategy_hash` | `[u8; 32]` | SHA-256 of the canonical strategy JSON |
| `strategy_version` | `u32` | Strictly increasing |
| `eval_trades` | `u32` | Last passing evaluation |
| `eval_return_bps` | `i32` | |
| `eval_max_drawdown_bps` | `u16` | |
| `eval_profit_factor_x100` | `u16` | e.g. 135 = 1.35 |
| `created_at`, `updated_at` | `i64` | Unix seconds |
| `bump` | `u8` | |

Space is allocated with `#[derive(InitSpace)]` (`8 + Agent::INIT_SPACE`).

## Instructions

Every instruction except `register_agent` requires `has_one = owner` and an `owner: Signer`. A non-owner gets `Unauthorized`.

| Instruction | Effect |
|---|---|
| `register_agent(agent_id, name, max_trade_bps, max_daily_loss_bps, max_open_positions, allowed_tokens)` | Creates the PDA (the owner pays) with status `Training` |
| `update_limits(max_trade_bps, max_daily_loss_bps, max_open_positions, allowed_tokens)` | Validates ranges. Rejected if `Stopped`. Moves `Eligible` back to `Training` (the old evaluation no longer applies) |
| `update_strategy(strategy_hash, version)` | `version` must be greater than the current one (replay protection), and the hash must not be all zeros. Moves `Eligible` and `Stopped` back to `Training`. `Paused` stays `Paused` |
| `submit_evaluation(trades, return_bps, max_drawdown_bps, profit_factor_x100)` | Needs a strategy and status `Training` or `Eligible`. Passes only if trades ≥ 10, drawdown ≤ 2000 bps and PF ≥ 110; otherwise it fails with `EvaluationNotMet` and stores nothing. On success it stores the metrics and sets `Eligible` |
| `set_status(new_status)` | Allowed: `Training → Paused`, `Eligible → Paused`, `Paused → Training`. Everything else is `InvalidStatusTransition`. Rejected with `AgentStopped` if the agent is stopped |
| `emergency_stop()` | Sets `Stopped` from any state |

### Status machine

```mermaid
stateDiagram-v2
    [*] --> Training: register_agent
    Training --> Eligible: submit_evaluation (pass)
    Eligible --> Eligible: submit_evaluation (pass)
    Eligible --> Training: update_strategy / update_limits
    Training --> Paused: set_status
    Eligible --> Paused: set_status
    Paused --> Training: set_status
    Training --> Stopped: emergency_stop
    Eligible --> Stopped: emergency_stop
    Paused --> Stopped: emergency_stop
    Stopped --> Training: update_strategy (new version)
```

`Stopped` is final, with one documented exception: approving a **new** strategy version (`update_strategy`) moves the agent back to `Training`. Once stopped, its limits can't be changed and it can't be resumed or evaluated.

## Errors

`Unauthorized`, `InvalidLimit`, `NameTooLong` (also covers an empty name), `TooManyTokens` (also covers an empty list), `StaleStrategyVersion`, `InvalidStatusTransition`, `AgentStopped`, `EvaluationNotMet`, `NoStrategy`.

## Events

`AgentRegistered`, `LimitsUpdated`, `StrategyUpdated`, `EvaluationSubmitted`, `StatusChanged`, `EmergencyStopped`.

## Trust model

Evaluation metrics are **submitted by the owner (self-reported)**. The program checks them against the thresholds, but it can't confirm the backtest behind them actually happened. Future work: a verifier/oracle signer that co-signs `submit_evaluation`.

`Eligible` does **not** enable real-money trading in this version.
