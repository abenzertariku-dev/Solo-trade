# Solo Trade

> Teach an AI trader in plain English. Prove it with virtual money. Lock its rules on Solana.

**Status: work in progress** (Dev3pack Global Solana Hackathon). This README grows as features land, and it only lists features that actually work.

## What works so far

- **Wallet sign-in** (Phantom, Solflare) on Solana devnet using Sign-in-with-Solana: the server issues a nonce, the wallet signs it, the server verifies the ed25519 signature with `tweetnacl` and sets an httpOnly JWT cookie. Nonces are single-use and expire after 5 minutes.
- **Create an agent** in a 3-step wizard (identity → market & risk → review). Your wallet signs `register_agent` on devnet, and the app shows the signature with an Explorer link.
- **The chain is the source of truth.** When saving an agent, the server derives the agent's address (PDA) from the signed-in wallet and reads the name, limits, tokens and status from the on-chain account, never from the browser. A transaction is only logged as activity if it confirmed and touched that agent's account.
- **Agent detail page:** status, limits, and an **on-chain record panel**. Its **Verify** button compares the app's record with the Solana account field by field (owner, status, limits, tokens, strategy fingerprint).
- **Pause / Resume / Emergency Stop**, each recorded on-chain and signed by the owner. The sidebar has **Emergency Stop All**, which batches every active agent into one wallet approval.
- **Dashboard:** your agents, quick actions, and recent on-chain activity linked to Explorer.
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

## Repository layout

```
app-web/      Next.js 15 app (UI + API route handlers)
  app/(app)/  signed-in pages, wrapped in the AppShell layout
  app/api/    route handlers (auth/*, agents, agents/[id], activity)
  components/ ui/, layout/, wallet/, auth/, agents/, dashboard/
  lib/        agents/, auth/, db/, solana/ (incl. idl/), api/, validation/, utils/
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

If a required env var is missing, the API returns HTTP 503 with the variable's name instead of failing silently.

## Safety

- Paper trading and backtesting only. **No real-money trading** in this version.
- All balances are **virtual funds**.
- Educational project, not financial advice.

## License

MIT
