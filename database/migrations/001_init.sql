-- Solo Trade: initial schema
-- Run in the Supabase SQL editor (or `supabase db push`).
-- All access goes through Next.js server routes using the service role key.
-- RLS is enabled with NO policies, so the anon/public key cannot read or write anything.

create extension if not exists "pgcrypto";

-- Users: identity = wallet public key (Sign-in-with-Solana)
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  wallet_pubkey text not null unique,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists auth_nonces (
  id uuid primary key default gen_random_uuid(),
  wallet_pubkey text not null,
  nonce text not null unique,
  expires_at timestamptz not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists auth_nonces_wallet_idx on auth_nonces (wallet_pubkey, nonce);

create table if not exists agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 32),
  avatar text not null,
  onchain_address text unique,
  agent_id_onchain bigint not null,
  status text not null default 'training'
    check (status in ('training', 'eligible', 'paused', 'stopped')),
  risk_level text not null check (risk_level in ('conservative', 'balanced', 'aggressive')),
  limits jsonb not null,
  allowed_tokens text[] not null default '{SOL}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, agent_id_onchain)
);
create index if not exists agents_user_idx on agents (user_id);

create table if not exists strategy_versions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  version int not null check (version > 0),
  strategy jsonb not null,
  hash text not null,
  approved boolean not null default false,
  onchain_signature text,
  created_at timestamptz not null default now(),
  unique (agent_id, version)
);

create table if not exists training_messages (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  role text not null check (role in ('user', 'agent', 'system')),
  content text not null,
  proposed_changes jsonb,
  created_at timestamptz not null default now()
);
create index if not exists training_messages_agent_idx on training_messages (agent_id, created_at);

create table if not exists backtests (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  strategy_version int not null,
  params jsonb not null,
  metrics jsonb not null,
  equity jsonb not null,
  trades jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists backtests_agent_idx on backtests (agent_id, created_at desc);

create table if not exists paper_sessions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'stopped')),
  start_balance numeric not null,
  balance numeric not null,
  positions jsonb not null default '[]',
  equity jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists paper_sessions_agent_idx on paper_sessions (agent_id, created_at desc);

create table if not exists paper_trades (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references paper_sessions (id) on delete cascade,
  side text not null check (side in ('long')),
  token text not null,
  qty numeric not null,
  entry_price numeric not null,
  exit_price numeric,
  pnl numeric,
  reason_in text,
  reason_out text,
  opened_at timestamptz not null,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists paper_trades_session_idx on paper_trades (session_id, opened_at);

create table if not exists evaluations (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  result jsonb not null,
  passed boolean not null,
  onchain_signature text,
  created_at timestamptz not null default now()
);

create table if not exists onchain_events (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  kind text not null,
  signature text not null,
  slot bigint,
  created_at timestamptz not null default now()
);
create index if not exists onchain_events_agent_idx on onchain_events (agent_id, created_at desc);

create table if not exists candles_cache (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  timeframe text not null check (timeframe in ('1h', '4h', '1d')),
  ts timestamptz not null,
  o double precision not null,
  h double precision not null,
  l double precision not null,
  c double precision not null,
  v double precision not null,
  created_at timestamptz not null default now(),
  unique (symbol, timeframe, ts)
);

-- Lock everything down: no policies = no access for anon/authenticated roles.
alter table users enable row level security;
alter table auth_nonces enable row level security;
alter table agents enable row level security;
alter table strategy_versions enable row level security;
alter table training_messages enable row level security;
alter table backtests enable row level security;
alter table paper_sessions enable row level security;
alter table paper_trades enable row level security;
alter table evaluations enable row level security;
alter table onchain_events enable row level security;
alter table candles_cache enable row level security;
