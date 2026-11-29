# Solo Trade

> Teach an AI trader in plain English. Prove it with virtual money. Lock its rules on Solana.

**Status: work in progress** (Dev3pack Global Solana Hackathon). This README grows as features land, and it only lists features that actually work.

## What works so far

- **Wallet sign-in** (Phantom, Solflare) on Solana devnet using Sign-in-with-Solana: the server issues a nonce, the wallet signs it, the server verifies the ed25519 signature with `tweetnacl` and sets an httpOnly JWT cookie. Nonces are single-use and expire after 5 minutes.
- **Create an agent** in a 3-step wizard (identity → market & risk → review). Your wallet signs `register_agent` on devnet, and the app shows the signature with an Explorer link.
- **The chain is the source of truth.** When saving an agent, the server derives the agent's address (PDA) from the signed-in wallet and reads the name, limits, tokens and status from the on-chain account, never from the browser. A transaction is only logged as activity if it confirmed and touched that agent's account.
- **Agent detail page:** status, limits, and an **on-chain record panel**. Its **Verify** button compares the app's record with the Solana account field by field (owner, status, limits, tokens, strategy fingerprint).
- **Pause / Resume / Emergency Stop**, each recorded on-chain and signed by the owner. The sidebar has **Emergency Stop All**, which batches every active agent into one wallet approval.
- **Training Studio:** chat with your agent on the left and watch its live strategy on the right (tabs on mobile).
  - You type plain English. The AI (Google Gemini by default, or Anthropic Claude) replies with what it understood and proposes rule cards, each with **Accept / Edit / Reject**. Cards are color-coded: entry green, exit blue, risk yellow, filter purple.
  - **Risk values are clamped to the on-chain limits in code**, whatever the AI says, with a warning such as *"This exceeds your on-chain limit of 10%. I'll cap it at 10%."*
  - Rules can be added, edited, deleted and reordered without code, and there's a **View JSON** toggle.
  - **Approve & Save Version** validates the strategy, hashes the canonical JSON (SHA-256), and sends `update_strategy(hash, version)` from your wallet. The app then confirms that the chain holds that exact fingerprint.
  - **Version history** with a diff and **Revert** (revert creates a new on-chain version, since versions only go up).
- **Backtests** of any approved strategy version on **real historical candles** (SOL, JUP, BONK, JTO, PYTH, RAY; 1h / 4h / 1d; 30d / 90d / 1y).
  - Configurable virtual balance, fee and slippage.
  - Metrics: total return, win rate, max drawdown, profit factor, average win and loss, Sharpe-like ratio, and buy-and-hold comparison.
  - Charts: equity curve against buy-and-hold, plus a candle chart with buy and sell markers.
  - A **trade log that explains every trade**, e.g. *"price −3.6% in 1 day and RSI(14)=27.4 < 35 → Stop loss hit (−3%)"*.
  - **Compare with version…** overlays another version's equity curve. Every run is saved.
- **Paper trading** with $10,000 of **virtual funds**:
  - **Fast replay** replays the last 7 days of real candles bar by bar. You see candles and buy/sell markers animate, a live feed of the agent's decisions with reasons (including entries blocked by risk rules), open positions with unrealized P&L, and equity. The browser runs the engine for the animation; the server then recomputes the same run and saves it (`paper_sessions` + `paper_trades`).
  - **Live session** re-evaluates the strategy on each newly closed candle, polling every minute while the page is open, and shows the live price, open positions and trades.
  - The dashboard's total virtual balance is the sum of each agent's latest paper session.
- **Evaluation report:** pass or fail for each criterion, with its value:
  - a backtest of at least 90 days on the live version
  - at least 10 trades
  - max drawdown ≤ 20%
  - profit factor ≥ 1.1
  - no risk-limit violations, checked independently on every trade's size and on how many positions were open at once
  - the strategy matches its on-chain fingerprint

  The report also gives a risk score (Low / Medium / High), strengths and weaknesses, an **AI-written summary**, and the remaining requirements. When every criterion passes, **Submit evaluation on-chain** sends `submit_evaluation`. The program re-checks the thresholds and marks the agent **Eligible**, and the app then confirms the chain holds exactly those metrics. *Eligible does not enable real-money trading in this version.*
- **Markets:** live prices, 24h change, volume, market cap and 7-day sparklines, labelled with their source (CoinGecko, with Binance as fallback). Each token has a candle chart (1h/4h/1d) and a shortcut to backtest it with any agent allowed to trade it.
- **Dashboard:** your agents, quick actions, recent on-chain activity linked to Explorer, and a live market strip.
- **Wallet page:** address, devnet SOL balance, faucet link, and every agent account your wallet owns on-chain, with **Import** for any agent missing from the app.
- **Database:** Supabase Postgres (`database/migrations/`), with RLS enabled and service-role access only.

## Smart contract (Solana devnet)

| | |
|---|---|
| Program ID | [`2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt`](https://explorer.solana.com/address/2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt?cluster=devnet) |
| Deploy tx | [`B567G2X4…GXX5k`](https://explorer.solana.com/tx/B567G2X4cc7pbQbBf2rahUzNHLro1ifShp6mcZTKRLPENhTcYDBqKmcb58WjS2iuggcpHpyZEu4xQfpnUGgXX5k?cluster=devnet) |
| Framework | Anchor 1.1.2 |
| Tests | 33 passing (`anchor test`) |

The program stores each agent's owner, risk limits, strategy SHA-256 fingerprint, evaluation record and status. The owner can pause an agent or trigger an emergency stop. Instructions: `register_agent`, `update_limits`, `update_strategy`, `submit_evaluation`, `set_status`, `emergency_stop`. Full details are in [docs/smart-contract.md](docs/smart-contract.md).

> Evaluation metrics are submitted by the owner (self-reported). Future work: a verifier/oracle signer.

## Backtest engine

The engine lives in `app-web/lib/engine/`. It is pure TypeScript, deterministic, and unit-tested with known-answer tests. The same bar-by-bar simulator also powers paper trading.

- **No look-ahead.** Signals are evaluated on the **close of bar i**, using data up to bar i only, and orders fill at the **open of bar i+1**.
- **Fees and slippage.** The fee is charged on the notional of every fill (default 0.1%). Slippage (default 0.05%) works against you: buys fill higher, sells lower.
- **Stops and targets intrabar.** Stop loss, trailing stop and take profit are checked with each bar's high and low. **If a bar touches both the stop and the target, the stop is assumed to hit first.** If a bar gaps through a level, it fills at the open. Trailing stops track the highest high of the previous bars.
- **Long-only spot.** A new position opens when the entry signal turns on (or when flat), so one signal doesn't open every position at once. Signal-based exits close all open positions at the next open.
- **Risk is enforced in code, independent of the AI.** Position size is the lower of the strategy's value and the on-chain cap. Max open positions is enforced. A daily loss lockout (UTC day) blocks new entries once the day's loss reaches the limit. Blocked entries are recorded with their reason.
- **Indicators.** SMA, EMA, RSI (Wilder), % change, and volatility (population stdev of bar returns). Indicators warm up on history before the test window. The strategy volatility filter uses a 24-bar window.
- **Data.** Candles come from Binance's public market-data mirror (`data-api.binance.vision`): OHLCV, where `v` is quote volume in USDT. CoinGecko is the fallback. Candles are cached in Supabase (`candles_cache`).
- **Metrics.** Max drawdown is peak to trough on the equity curve. Profit factor is gross profit / gross loss (∞ when there are no losses). "Sharpe-like" is the annualised mean / stdev of per-bar equity returns with a risk-free rate of 0.

> Simulated and historical results do not guarantee future performance.

## Repository layout

```
app-web/      Next.js 15 app (UI + API route handlers)
  app/(app)/  signed-in pages, wrapped in the AppShell layout
  app/api/    route handlers (auth/*, agents, agents/[id], .../train, .../strategies, .../backtest, market/*, activity)
  components/ ui/, layout/, wallet/, auth/, agents/, studio/, backtest/, market/, charts/, dashboard/
  lib/        agents/, ai/, auth/, db/, engine/, market/, solana/ (incl. idl/), strategy/, api/, validation/, utils/
  tests/      vitest
blockchain/   Anchor workspace (solo_trade program, Solana devnet)
database/     Supabase Postgres migrations
docs/         architecture, smart contract, strategy schema, demo script
```

## Local setup

Prerequisites: Node 20+, a Supabase project, and a Phantom or Solflare wallet set to **devnet**.

1. **Database:** in the Supabase SQL editor, run `database/migrations/001_init.sql`, then `002_service_role_grants.sql`. Newer Supabase projects need the grants step, or you get `42501 permission denied`.
2. **Env:** copy `.env.example` to `app-web/.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API). The service role key is used only on the server.
   - `SESSION_SECRET`: at least 32 random characters, e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `NEXT_PUBLIC_PROGRAM_ID`: the deployed program ID, already filled in `.env.example`.
   - **AI:** `AI_PROVIDER=gemini` with `GEMINI_API_KEY` (from Google AI Studio). Optionally set `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) and `GEMINI_FALLBACK_MODEL` (default `gemini-3.6-flash`, used when the default is overloaded). The alternative is `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`, default `claude-opus-5-5`). Without a key, the Studio shows a setup message and rules can still be built by hand.
3. **Run:**

```bash
cd app-web
npm install
npm run dev          # http://localhost:3000
```

**Checks**, run from the repo root:

```bash
npm run lint
npm run typecheck
npm test
```

`npm --prefix app-web run test:ai-live:gemini` (or `test:ai-live:anthropic`) runs the opt-in live AI parsing tests against the real model. They check four things: the demo instruction becomes entry, exit and risk rules; "risk 30%" is capped at the on-chain limit with a warning; an exit condition plus a volatility filter are picked up; and off-topic requests are declined.

If a required env var is missing, the API returns HTTP 503 with the variable's name instead of failing silently.

## Safety

- Paper trading and backtesting only. **No real-money trading** in this version.
- All balances are **virtual funds**.
- Educational project, not financial advice.

## License

MIT
