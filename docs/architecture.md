# Architecture

Solo Trade is a single Next.js 15 app (`app-web/`). Its UI and its API route handlers deploy together. The other parts are a Solana Anchor program (`blockchain/`) and a Supabase Postgres database (`database/`).

## Components

| Part | Responsibility | Code |
|---|---|---|
| Browser UI | Pages, charts, wallet connection, signing every on-chain tx, fast-replay animation | `app-web/app/(app)`, `components/` |
| Auth | Sign-in-with-Solana (nonce → wallet signature → ed25519 verify → httpOnly JWT), plus middleware that protects app pages | `lib/auth`, `app/api/auth/*`, `middleware.ts` |
| Agents API | Save agents registered on-chain, sync status from chain, record verified on-chain events | `app/api/agents/*`, `lib/db/agents.ts`, `lib/solana/server.ts` |
| AI layer | Provider-agnostic `generateJSON` (Gemini or Anthropic), the Studio prompt, schema-validated rule proposals with one retry, evaluation summaries | `lib/ai/*` |
| Strategy core | Strict zod schema, apply / clamp / hash / describe / diff | `lib/validation/strategy.ts`, `lib/strategy/*` |
| Engine | Indicators, signal evaluation with reasons, risk checks, bar-by-bar simulator, backtest, paper, metrics. Pure and deterministic | `lib/engine/*` |
| Market data | Binance public mirror (candles), CoinGecko (quotes), Supabase candle cache, fallbacks | `lib/market/*` |
| Evaluation | Criteria, risk score, conversion to on-chain metrics | `lib/evaluation/*` |
| Program | Ownership, limits, strategy fingerprint, evaluation, status, emergency stop | `blockchain/programs/solo_trade` |
| Database | Users, nonces, agents, strategy versions, training messages, backtests, paper sessions and trades, evaluations, on-chain events, candle cache | `database/migrations/*` |

## The trust rule: write on-chain, read it back

Every state-changing action follows the same pattern:

1. **Prepare (server).** Validate the input and clamp it to the on-chain limits. Compute what the chain should hold afterwards: a strategy hash and version, or evaluation metrics.
2. **Sign (browser).** The owner's wallet sends the instruction. The server never holds keys.
3. **Confirm (server).** Check that the transaction confirmed and touched this agent's account. Re-read the account from Solana, and only accept the change if the chain holds exactly the expected values. Then update the database and log the event.

The agent page's **Verify** button repeats step 3 from the browser, comparing the app's record with the account field by field.

## Training Studio flow

```mermaid
sequenceDiagram
  participant U as User
  participant UI as Studio (browser)
  participant API as /api/agents/:id/train
  participant AI as Gemini / Claude
  U->>UI: "Buy JUP when it drops 5% in a day…"
  UI->>API: message + current draft strategy
  API->>AI: system prompt (schema, rules) + history + draft + on-chain limits
  AI-->>API: JSON {understanding, proposedChanges, clarifyingQuestion}
  API->>API: zod validate (retry once) → clamp every change to on-chain limits
  API-->>UI: agent message + proposals (with warnings)
  U->>UI: Accept / Edit / Reject per card
  UI->>UI: applyChange + clamp + schema check → live strategy
  U->>UI: Approve & Save Version
  UI->>API: prepare → {version, sha256}
  UI->>UI: wallet signs update_strategy(hash, version)
  UI->>API: confirm(signature) → chain hash == sha256 ✔
```

## Engine

The engine is one simulator (`lib/engine/simulator.ts`), and backtests, fast replay and live paper sessions all use it:

- **Signals** come from the close of bar *i*, and **fills** happen at the open of *i+1*.
- **Intrabar stop and target** checks; when a bar touches both, the stop is assumed first.
- **Fees and slippage** on every fill.
- **Risk checks** on every entry: size cap, max open positions, daily-loss lockout.

Live paper sessions are stateless: each poll recomputes the session from its start time. That makes them reproducible and easy to verify.
