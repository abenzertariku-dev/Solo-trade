# Solo Trade

> **Teach an AI trader in plain English. Prove it with virtual money. Lock its rules on Solana.**

![Solana Devnet](https://img.shields.io/badge/Solana-Devnet-9945FF) ![Next.js 15](https://img.shields.io/badge/Next.js-15-black) ![Anchor 1.1](https://img.shields.io/badge/Anchor-1.1.2-14F1B5) ![Tests](https://img.shields.io/badge/tests-85%20unit%20%2B%2033%20on--chain-1FE39A)

- **Live demo:** https://solo-trade.vercel.app (Solana devnet; connect Phantom set to devnet)
- **Demo video:** _add the link after recording (script: [docs/demo-script.md](docs/demo-script.md))_

Solo Trade lets anyone create a **personal AI trading agent**, **teach it in a conversation**, and **test it with virtual money** on real Solana market data, with no code. Each agent's identity, owner, risk limits, strategy fingerprint and status live **on-chain** in a custom Anchor program, so its rules are verifiable and the owner stays in control, down to an on-chain **emergency stop**.

> ⚠️ Educational project. **No real-money trading.** All balances are **virtual funds**. Not financial advice.

---

## Problem, solution, and what's different

**Problem.** Automated trading tools want code, give opaque bots, or ask you to trust a black box with real money. Beginners can't express a strategy, test it honestly, or prove what a bot was allowed to do.

**Solution.** Describe your rules in plain English. The AI turns them into explicit, editable rules. A deterministic engine backtests them on real historical candles and paper trades them with virtual money. Everything that matters for trust (who owns the agent, its risk limits, which strategy it runs, whether it passed evaluation, and whether it's stopped) is recorded on Solana.

**What's different:**
- **The AI proposes and the user decides.** Every rule is a card you accept, edit or reject. The AI never writes the strategy wholesale.
- **Risk limits are enforced in code and on-chain, not by the AI.** If you ask for "risk 30%", it's capped at your on-chain 10%, and the app tells you why.
- **Verifiable strategy.** Each approved version's SHA-256 fingerprint is written on-chain, and **Verify** re-reads the chain to prove the app runs exactly that strategy.
- **Honest testing.** No look-ahead, fees and slippage on every fill, stop-first when a bar touches both levels, and a trade log that explains every trade.

## Features (all working)

| Area | What you can do |
|---|---|
| **Sign in** | Connect Phantom or Solflare on devnet. Sign-in-with-Solana: the server issues a nonce, the wallet signs, the server verifies with `tweetnacl` and sets an httpOnly JWT cookie. |
| **Create agent** | 3-step wizard: name and avatar, then tokens and risk level (limits sliders), then review. Your wallet signs `register_agent`, and the server reads the result back from the chain. |
| **Agent page** | Status, limits, latest backtest and equity curve. **On-chain record** panel with **Verify** (owner, status, limits, tokens and strategy fingerprint compared field by field). Pause / Resume / **Emergency Stop**, each on-chain. **Emergency Stop All** in the sidebar. |
| **Training Studio** | Chat on the left, live strategy on the right (tabs on mobile). The agent greets you in character, with suggestion chips, a typing indicator and a typewriter reply. Proposed rule cards (entry green, exit blue, risk yellow, filter purple) have **Accept / Edit / Reject**. Risk is clamped to on-chain limits, with a warning and an **Update limits** dialog. You can also add, edit, delete and reorder rules without code, or **View JSON**. **Approve & Save Version** hashes the strategy, sends `update_strategy`, and confirms the chain fingerprint matches. Version history has diff and revert. |
| **Backtest** | Any approved version on real candles (6 tokens, 1h/4h/1d, 30d/90d/1y), with your choice of balance, fees and slippage. Metrics grid, equity against buy-and-hold, **compare with another version**, candle chart with trade markers, and a **trade log with reasons in and out**. Every run is saved. |
| **Paper trading** | **Fast replay** of the last 7 days, bar by bar: animated candles and markers, a decision feed (including entries blocked by risk rules), positions and equity. The server recomputes and saves the run. **Live session** runs on newly closing candles (polled every minute). All with $10,000 of virtual funds. |
| **Evaluation** | Pass or fail per criterion with values, a risk score, strengths and weaknesses, an **AI-written summary** and remaining requirements. **Submit evaluation on-chain** sends `submit_evaluation`; the program re-checks and marks the agent **Eligible**. |
| **Markets / Dashboard** | Live prices, 24h change, volume, market cap and 7-day sparklines (labelled with their source). Token candle charts with a backtest-this-token shortcut. The dashboard shows total virtual balance, agents, quick actions, on-chain activity and a market strip. |

## Core user journey

1. Connect Phantom (devnet) and sign the sign-in message.
2. **Create an agent:** name, avatar, tokens and risk limits. It's registered on-chain, and the agent page shows its PDA with an Explorer link.
3. Open the **Training Studio** and type: *"Never risk more than 2% per trade. Buy JUP when it drops 5% in a day and RSI is under 35. Take profit at 10%, stop loss at 5%."*
4. The agent explains what it understood and proposes rule cards. Accept them, then **Approve & Save Version 1**. The SHA-256 fingerprint is written on-chain, and Verify shows it matches.
5. **Backtest** 90 days or 1 year on real JUP candles: return, win rate, drawdown, profit factor, equity against buy-and-hold, and why each trade happened.
6. **Paper trade:** fast-replay the last 7 days with $10,000 of virtual funds.
7. **Evaluation:** when every criterion passes, **Submit evaluation on-chain**, and the agent becomes **Eligible**.
8. **Pause** or **Emergency stop** at any time. Each is recorded on-chain.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js UI<br/>React + Tailwind]
    W[Phantom / Solflare]
    ENG1[Engine<br/>fast-replay animation]
  end
  subgraph Server["Next.js route handlers (app/api)"]
    AUTH[SIWS auth + JWT]
    AG[Agents / strategies / evaluation]
    BT[Backtest + paper engine]
    AI[AI layer<br/>Gemini / Claude]
    MD[Market data + cache]
  end
  UI <--> AUTH & AG & BT & MD
  AG --> AI
  AG & BT & MD <--> DB[(Supabase Postgres<br/>service role only)]
  MD --> EXT[Binance public mirror<br/>CoinGecko]
  AI --> LLM[Google Gemini API<br/>or Anthropic API]
  W -- signs txs --> SOL[[Solana devnet<br/>solo_trade program]]
  AG -- reads accounts, verifies txs --> SOL
  UI -- reads accounts --> SOL
```

The browser signs every on-chain transaction with the user's wallet. The server never holds a private key. After each transaction, the server re-reads the chain account (the source of truth) and only then updates the database. More detail: [docs/architecture.md](docs/architecture.md).

## On-chain vs off-chain

| On-chain (Solana `solo_trade` program) | Off-chain (Next.js + Supabase) |
|---|---|
| Agent ownership (PDA per owner + id) | AI chat and rule proposals |
| Risk limits: max trade %, max daily loss %, max open positions, allowed tokens | Strategy JSON and version history |
| Strategy **SHA-256 fingerprint** + version (replay-protected) | Market data, candle cache |
| Evaluation metrics + **Eligible** status | Backtests, paper sessions, trade logs |
| Status: Training / Eligible / Paused / **Stopped** (emergency stop) | Evaluation report, AI summary |

## Smart contract

| | |
|---|---|
| Program ID | [`2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt`](https://explorer.solana.com/address/2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt?cluster=devnet) |
| Deploy tx | [`B567G2X4…GXX5k`](https://explorer.solana.com/tx/B567G2X4cc7pbQbBf2rahUzNHLro1ifShp6mcZTKRLPENhTcYDBqKmcb58WjS2iuggcpHpyZEu4xQfpnUGgXX5k?cluster=devnet) (slot 527387783) |
| IDL | on-chain (metadata account `GUvbBjMfE8WchRPhn94wveT5V3Vy51wB36HXDVUz3JfF`) |
| Framework | Anchor 1.1.2, Solana CLI 3.1.10, Rust 1.89.0 |
| Tests | 33 passing (`anchor test`): every instruction, every failure case |

- **Account `Agent`.** PDA seeds are `["agent", owner, agent_id_le_u64]`. Fields: owner, id, name, status, limits (bps), allowed token mints, strategy hash and version, evaluation metrics, timestamps.
- **Instructions:** `register_agent`, `update_limits`, `update_strategy` (version must increase), `submit_evaluation` (Eligible only if trades ≥ 10, drawdown ≤ 2000 bps and PF ≥ 110), `set_status` (Training ↔ Paused), `emergency_stop`.
- **Errors:** `Unauthorized`, `InvalidLimit`, `NameTooLong`, `TooManyTokens`, `StaleStrategyVersion`, `InvalidStatusTransition`, `AgentStopped`, `EvaluationNotMet`, `NoStrategy`.
- **Events:** `AgentRegistered`, `LimitsUpdated`, `StrategyUpdated`, `EvaluationSubmitted`, `StatusChanged`, `EmergencyStopped`.

The status machine and full details are in [docs/smart-contract.md](docs/smart-contract.md). To verify the deployment yourself:

```bash
solana program show 2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt --url devnet
anchor idl fetch 2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt --provider.cluster devnet
```

> Evaluation metrics are submitted by the owner (**self-reported**). The program checks them against its thresholds but can't confirm the backtest behind them. Future work: a verifier/oracle co-signer.

## Strategy schema

The AI may only produce changes in this schema (validated with zod). Full reference: [docs/strategy-schema.md](docs/strategy-schema.md).

```json
{
  "version": 1,
  "tokens": ["JUP"],
  "timeframe": "1h",
  "entry": { "logic": "ALL", "conditions": [
    { "type": "price_change_pct", "lookbackBars": 24, "op": "<", "value": -5 },
    { "type": "rsi", "period": 14, "op": "<", "value": 35 }
  ]},
  "exit": { "takeProfitPct": 10, "stopLossPct": 5 },
  "risk": { "positionSizePct": 2, "maxOpenPositions": 1, "maxDailyLossPct": 3 }
}
```

Condition types: `price_change_pct`, `rsi` (Wilder), `sma_cross`, `price_vs_sma`, `volume_change_pct`, `volatility_pct`. Optional filters: `maxVolatilityPct`, `minVolumeUsd`.

## Backtest engine assumptions

The engine lives in `app-web/lib/engine/`. It is pure TypeScript, deterministic, and unit-tested with known-answer tests. Backtests and paper trading use the same simulator.

- **No look-ahead.** Signals are evaluated on the close of bar *i* using data up to *i* only, and fill at the **open of bar *i+1***.
- **Fees** (default 0.1%) are charged on every fill. **Slippage** (default 0.05%) works against you on both sides.
- **Stops and targets** are checked inside each bar with its high and low. **If a bar touches both the stop and the target, the stop is assumed to hit first.** If price gaps through a level, the fill is at the open. Trailing stops use the highest high of the previous bars.
- **Long-only spot.** A new position opens when the entry signal turns on (or when flat). Signal exits close all positions at the next open.
- **Risk is enforced independently of the AI:**
  - position size is the lower of the strategy value and the on-chain cap
  - max open positions
  - a **daily loss lockout** (UTC day) that blocks new entries
  - blocked entries are logged with their reason
- **Data.** Candles come from the Binance public market-data mirror (`data-api.binance.vision`; OHLCV, where `v` is quote volume in USDT), with CoinGecko as the fallback. Candles are cached in Supabase. Indicators warm up on history before the test window.
- **Metrics:**
  - total return, and buy-and-hold for comparison
  - win rate, avg win and avg loss
  - max drawdown (peak to trough)
  - profit factor (∞ when there are no losses)
  - "Sharpe-like" ratio: annualised mean / stdev of bar returns, with a risk-free rate of 0

> Simulated and historical results do not guarantee future performance.

## Evaluation criteria

The thresholds are in `app-web/lib/evaluation/config.ts`. Profitability alone is not enough. Every criterion must pass:

| Criterion | Requirement |
|---|---|
| Backtest length (current version) | ≥ 90 days |
| Trades | ≥ 10 |
| Max drawdown | ≤ 20% |
| Profit factor | ≥ 1.1 |
| Risk-limit violations | 0 (independent check of each trade's size and how many trades were open at once) |
| Strategy fingerprint | on-chain hash = approved version |

The program enforces the same trades, drawdown and profit-factor thresholds on-chain. *Eligible does not enable real-money trading in this version.*

## Tech stack

- **Frontend and API:** Next.js 15 (App Router, route handlers) + TypeScript (strict), Tailwind CSS v4, framer-motion, lucide-react, lightweight-charts v5.
- **Wallet:** `@solana/wallet-adapter-react` (Phantom, Solflare), `@solana/web3.js`, `@anchor-lang/core`.
- **On-chain:** Rust + Anchor 1.1.2 program on Solana devnet.
- **Database:** Supabase Postgres, accessed server-side only with the service role key. RLS is on, with no policies.
- **AI:** Google Gemini via `@google/genai` (default), or Anthropic Claude via `@anthropic-ai/sdk`. Both use structured JSON output plus zod validation.
- **Market data:** Binance public mirror + CoinGecko.
- **Tests:** Vitest (85 unit tests), Anchor mocha (33), live AI parsing suites, and end-to-end scripts run against devnet during development.

## Folder structure

```
.
├── app-web/                      Next.js app (UI + API)
│   ├── app/
│   │   ├── page.tsx              landing + sign-in
│   │   ├── (app)/                signed-in pages (AppShell layout)
│   │   │   ├── dashboard/  markets/  studio/  wallet/
│   │   │   └── agents/  new/  [id]/{page, studio, backtest, paper, evaluation}
│   │   └── api/
│   │       ├── auth/{nonce,verify,logout,session}
│   │       ├── agents/  agents/[id]/{train,strategies,backtest,paper,evaluation}
│   │       ├── market/{prices,candles}
│   │       └── activity/
│   ├── components/               ui, layout, wallet, auth, agents, studio, backtest,
│   │                             paper, evaluation, market, charts, dashboard
│   ├── lib/
│   │   ├── ai/                   provider (gemini | anthropic), prompts, parseStrategy, summaries
│   │   ├── engine/               indicators, strategyRunner, risk, simulator, backtest, paper, metrics
│   │   ├── evaluation/           config (thresholds), evaluate
│   │   ├── market/               binance, coingecko, cache, provider
│   │   ├── strategy/             changes (apply), clamp, hash, describe, view (cards, diff)
│   │   ├── solana/               config, program client + PDAs, server reads, explorer, idl/
│   │   ├── db/                   supabase + queries per table
│   │   └── auth/  validation/  agents/  api/  utils/
│   ├── tests/                    vitest (+ tests/live: opt-in AI parsing suites)
│   └── middleware.ts             protects app pages
├── blockchain/                   Anchor workspace (programs/solo_trade, tests/solo_trade.ts)
├── database/migrations/          001_init.sql, 002_service_role_grants.sql
└── docs/                         architecture, smart-contract, strategy-schema, demo-script
```

## Setup

**Prerequisites:**
- Node 20+
- A Supabase project
- A Gemini API key (Google AI Studio) or an Anthropic API key
- Phantom or Solflare set to **devnet**, with a little devnet SOL ([faucet.solana.com](https://faucet.solana.com))

1. **Database.** In the Supabase SQL editor, run [`database/migrations/001_init.sql`](database/migrations/001_init.sql), then [`002_service_role_grants.sql`](database/migrations/002_service_role_grants.sql). The second is required on newer projects, or you'll get `42501 permission denied`.
2. **Env.** Copy `.env.example` to `app-web/.env.local` and fill it in (see [Environment variables](#environment-variables)).
3. **Run:**
   ```bash
   cd app-web
   npm install
   npm run dev                       # http://localhost:3000
   ```
4. **Checks**, from the repo root:
   ```bash
   npm run lint && npm run typecheck && npm test
   npm --prefix app-web run test:ai-live:gemini    # optional, calls the real model
   ```
5. **Program** (optional: it's already deployed). Run this in Linux/WSL with Anchor 1.1.2:
   ```bash
   cd blockchain && npm install && anchor build && anchor test
   anchor deploy --provider.cluster devnet
   ```

### Environment variables

| Variable | Where | Required | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SOLANA_CLUSTER` | client | yes | `devnet` |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | client | yes | `https://api.devnet.solana.com` or your own RPC |
| `NEXT_PUBLIC_PROGRAM_ID` | client | yes | `2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt` |
| `NEXT_PUBLIC_SUPABASE_URL` | server | yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | yes | never exposed to the browser |
| `SESSION_SECRET` | **server only** | yes | ≥ 32 random chars (`openssl rand -hex 32`) |
| `AI_PROVIDER` | server | yes | `gemini` (default) or `anthropic` |
| `GEMINI_API_KEY` | **server only** | if gemini | Google AI Studio key |
| `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL` | server | no | defaults `gemini-3.5-flash-lite` / `gemini-3.6-flash` |
| `ANTHROPIC_API_KEY` | **server only** | if anthropic | |
| `ANTHROPIC_MODEL` / `ANTHROPIC_EFFORT` | server | no | defaults `claude-opus-5-5` / `low` |
| `COINGECKO_API_KEY` | server | no | optional demo key |

### Deploy the frontend (Vercel)

1. Go to [vercel.com/new](https://vercel.com/new) and import the GitHub repo.
2. Set **Root Directory** to **`app-web`**. The framework (Next.js) is detected automatically.
3. Under **Environment Variables**, add every variable from the table above. Use the same values as `.env.local`, but generate a new `SESSION_SECRET` for production.
4. Click **Deploy**. API routes run as Node functions (backtests use up to 60s, within the Hobby limit). The middleware uses the Node runtime.
5. Open the URL, connect Phantom on **devnet**, and sign in.

CLI alternative (used for the live deployment): run `vercel link` inside `app-web`, add each variable with `printf %s "$VALUE" | vercel env add NAME --environment production` (no trailing newline), then `vercel deploy --prod`.

## API endpoints

All routes are under `/api` and return JSON, with errors as `{ "error": "message" }`. Routes marked 🔒 need the session cookie.

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/nonce` `{ wallet }` | returns `{ nonce, message, expiresAt }` |
| POST | `/auth/verify` `{ wallet, nonce, signature }` | verifies the ed25519 signature and sets the `st_session` cookie |
| POST | `/auth/logout` · GET `/auth/session` | end the session / current session |
| GET / POST 🔒 | `/agents` · `{ agentIdOnchain, avatar, riskLevel, signature? }` | list / save an agent already registered on-chain (fields are read from chain) |
| GET / PATCH 🔒 | `/agents/:id` · `{ action: "sync", signature?, kind? }` | detail + events + latest hash / re-sync from chain |
| GET / POST 🔒 | `/agents/:id/train` · `{ message, strategy }` | chat history + AI status / one AI turn → `{ userMessage, agentMessage }` |
| GET / POST 🔒 | `/agents/:id/strategies` · `{ action: "prepare", strategy }` · `{ action: "confirm", version, signature }` | approved versions / two-phase approval with on-chain fingerprint |
| GET / POST 🔒 | `/agents/:id/backtest` · `{ token, days: 30\|90\|365, version?, initialBalance?, feePct?, slippagePct?, timeframe? }` | saved runs (`?id=` for one) / run and save |
| GET / POST 🔒 | `/agents/:id/paper` · `{ action: "replay" \| "start", token }` · `{ action: "tick" \| "stop", sessionId }` | paper sessions |
| GET / POST 🔒 | `/agents/:id/evaluation` · `{ action: "prepare" }` · `{ action: "confirm", evaluationId, signature }` | report + AI summary / submit flow |
| GET | `/market/prices` · `/market/candles?symbol=SOL&tf=1h&days=7` | live quotes / closed candles |
| GET 🔒 | `/activity` | recent on-chain events across your agents |

Example: `POST /api/agents/:id/train` returns:

```json
{ "agentMessage": { "content": "I'll buy SOL when it drops 3% over 24 bars and RSI is under 40…",
  "proposedChanges": [ { "action": "update", "rule": { "kind": "position_size", "pct": 10 },
  "reason": "Risk 50% per trade", "warning": "This exceeds your on-chain limit of 10% per trade. I'll cap it at 10%." } ],
  "clarifyingQuestion": null } }
```

## Security notes

- **Wallet-based auth.** The sign-in message is single-use, expires after 5 minutes, and the server rebuilds it from the stored nonce. The session is an httpOnly, SameSite=Lax JWT (HS256).
- **Server-only secrets.** The Supabase service role key and AI keys are only read on the server. RLS is enabled with no policies, so the public key can't read or write anything.
- **No private keys stored.** Users sign every transaction in their own wallet.
- **The chain is the source of truth.**
  - Saved agents are derived from the signed-in wallet's PDA and read from the chain.
  - Status changes, strategy approvals and evaluations are recorded only after the server checks that the transaction confirmed, touched that agent's account, and that the chain now holds the expected values.
- **Risk clamping in code.** Every AI proposal, manual edit and save is capped to the on-chain limits, and the engine enforces them again on every simulated trade.
- **AI guardrails.** Output must match the schema (zod) or it's rejected (with one retry). Off-topic requests and requests for real trades or financial advice are declined. The AI never promises profits.

## Known limitations

- Devnet only. **No real-money trading.**
- Evaluation metrics are self-reported by the owner. The program checks thresholds, not provenance.
- Long-only spot simulation. No shorting, leverage or order-book depth.
- Live paper sessions only advance while the page is open (polling, no background worker), and act on closed candles.
- Free AI tiers can be rate-limited or overloaded. The app retries, falls back to a second model, then shows a clear message. Rules can always be built by hand.
- The OpenAI provider from the original plan is not implemented. Gemini and Anthropic are.
- Voice ("Explain this trade" with ElevenLabs) is not implemented.
- The demo strategy in the video (JUP dip buyer) was chosen by searching past data. It shows the evaluation flow and isn't a recommendation.

## Roadmap

- Real-money trading via **Jupiter**, starting with a user-approved mode (every trade signed).
- Automated trading with **session keys** and **on-chain spend limits**.
- **Verifier/oracle signer** for evaluations (removing self-reporting).
- **Solana Mobile (Seeker)** app.
- **AI agent marketplace** and **leaderboard**.
- **Voice**: explain trades out loud (ElevenLabs) and voice training in **Amharic** and other languages.
- Email + KYC for live trading.
- Background workers for always-on paper sessions.

## Team and hackathon

Built for the **Dev3pack Global Hackathon** (Solana track), November 2026.

Team: _add names and links_

## License

[MIT](LICENSE)

## Disclaimer

Solo Trade is an educational project. It is **not financial advice**. Backtests and paper trading use **virtual funds** and historical or live market data. **Simulated and historical results do not guarantee future performance.** Nothing in this app moves real money.
