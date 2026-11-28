# Solo Trade

> Teach an AI trader in plain English. Prove it with virtual money. Lock its rules on Solana.

**Status: work in progress** (Dev3pack Global Solana Hackathon). This README grows as features land, and it only lists features that actually work.

## What works so far

- Dark, mobile-first app shell: sidebar on desktop, icon rail on tablet, top bar and bottom nav on mobile
- Wallet connection (Phantom, Solflare) on **Solana devnet**
- Sign-in-with-Solana: the server issues a nonce, the wallet signs a message, the server verifies the ed25519 signature with `tweetnacl` and sets an httpOnly JWT session cookie. Nonces are single-use and expire after 5 minutes
- Protected app pages (`/dashboard`, `/wallet`)
- Wallet page: address, devnet SOL balance, Explorer link, faucet link, sign out
- Supabase Postgres schema (`database/migrations/001_init.sql`), with RLS enabled and service-role access only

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
  app/api/    route handlers (auth/nonce, auth/verify, auth/logout, auth/session)
  components/ ui/, layout/, wallet/, auth/
  lib/        auth/, db/, solana/, api/, validation/, utils/
  tests/      vitest
blockchain/   Anchor workspace (solo_trade program, Solana devnet)
database/     Supabase Postgres migrations
docs/         architecture, smart contract, strategy schema, demo script
```

## Local setup

Prerequisites: Node 20+, a Supabase project, and a Phantom or Solflare wallet set to **devnet**.

1. **Database:** in the Supabase dashboard, open the SQL editor and run `database/migrations/001_init.sql`.
2. **Env:** copy `.env.example` to `app-web/.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API). The service role key is used only on the server.
   - `SESSION_SECRET`: at least 32 random characters, e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `NEXT_PUBLIC_PROGRAM_ID` stays empty until the program is deployed.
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
