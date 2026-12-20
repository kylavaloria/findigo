-- Findigo: provider registry, services (as service-contract JSON), encrypted
-- provider secrets, action runs, workflow runs and connector logs.
-- Only the app server (secret key) reads or writes; RLS blocks the public key.

create table public.auth_challenges (
  nonce          text primary key,
  wallet_address text not null,
  expires_at     timestamptz not null,
  used_at        timestamptz,
  created_at     timestamptz not null default now()
);

create table public.providers (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  name         text not null check (char_length(name) between 1 and 80),
  description  text not null default '' check (char_length(description) <= 600),
  website      text,
  owner_wallet text,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  review_note  text,
  -- 'partner' = an independent app; 'first_party' = a service Findigo runs itself
  kind         text not null default 'partner' check (kind in ('partner', 'first_party')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index providers_owner_idx on public.providers (owner_wallet);

create table public.services (
  id          uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  slug        text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  definition  jsonb not null,
  enabled     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (provider_id, slug)
);

create table public.provider_secrets (
  provider_id uuid not null references public.providers (id) on delete cascade,
  name        text not null default 'apiKey',
  value_enc   text not null,
  hint        text not null,
  updated_at  timestamptz not null default now(),
  primary key (provider_id, name)
);

create table public.workflow_runs (
  id           uuid primary key default gen_random_uuid(),
  user_wallet  text not null,
  workflow_key text not null,
  title        text not null,
  input        jsonb not null default '{}',
  status       text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index workflow_runs_user_idx on public.workflow_runs (user_wallet, created_at desc);

create table public.runs (
  id              uuid primary key default gen_random_uuid(),
  user_wallet     text not null,
  service_id      uuid not null references public.services (id) on delete cascade,
  action_key      text not null,
  workflow_run_id uuid references public.workflow_runs (id) on delete set null,
  step            int,
  -- where the run is in prepare → (sign) → submit → status
  phase           text not null default 'prepare' check (phase in ('prepare', 'awaiting_signature', 'awaiting_user', 'done')),
  status          text not null default 'pending' check (status in ('pending', 'succeeded', 'failed', 'unknown')),
  input           jsonb not null default '{}',
  reference       text,
  tx_hash         text,
  pending_xdr     text,
  open_url        text,
  note            text,
  result          jsonb,
  idempotency_key text not null unique,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index runs_user_idx on public.runs (user_wallet, created_at desc);
create index runs_workflow_idx on public.runs (workflow_run_id, step);

create table public.connector_logs (
  id           bigint generated always as identity primary key,
  provider_id  uuid references public.providers (id) on delete cascade,
  service_id   uuid references public.services (id) on delete cascade,
  run_id       uuid references public.runs (id) on delete set null,
  connector    text not null,
  phase        text not null,
  ok           boolean not null,
  http_status  int,
  duration_ms  int not null,
  error        text,
  created_at   timestamptz not null default now()
);
create index connector_logs_provider_idx on public.connector_logs (provider_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['auth_challenges','providers','services','provider_secrets','workflow_runs','runs','connector_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
