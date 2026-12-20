-- Marketplace model: apps (providers) post listings; people buy with their wallet.
drop table if exists public.connector_logs;
drop table if exists public.runs;
drop table if exists public.workflow_runs;
drop table if exists public.services;

alter table public.providers drop constraint if exists providers_kind_check;
alter table public.providers add constraint providers_kind_check check (kind in ('partner', 'first_party'));
alter table public.providers
  add column tagline text not null default '' check (char_length(tagline) <= 120),
  add column category text not null default 'Shop',
  add column payout_wallet text check (payout_wallet ~ '^G[A-Z2-7]{55}$'),
  add column logo_path text,
  add column webhook_url text,
  add column approved_at timestamptz;

create table public.listings (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.providers (id) on delete cascade,
  title        text not null check (char_length(title) between 2 and 100),
  kind         text not null default 'product' check (kind in ('product', 'service')),
  category     text not null,
  summary      text not null default '' check (char_length(summary) <= 160),
  description  text not null default '' check (char_length(description) <= 3000),
  price_xlm    numeric(14, 7) not null check (price_xlm >= 0.1 and price_xlm <= 100000),
  image_paths  text[] not null default '{}',
  status       text not null default 'active' check (status in ('active', 'hidden', 'removed')),
  views        int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index listings_provider_idx on public.listings (provider_id, created_at desc);
create index listings_category_idx on public.listings (category) where status = 'active';

create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  listing_id      uuid not null references public.listings (id) on delete restrict,
  provider_id     uuid not null references public.providers (id) on delete restrict,
  buyer_wallet    text not null,
  payout_wallet   text not null,
  amount_xlm      numeric(14, 7) not null,
  buyer_note      text check (char_length(buyer_note) <= 500),
  status          text not null default 'awaiting_payment'
                  check (status in ('awaiting_payment', 'paid', 'delivered', 'cancelled')),
  pay_xdr         text,
  pay_hash        text,
  tx_hash         text unique,
  delivery_note   text check (char_length(delivery_note) <= 1000),
  webhook_status  text,
  idempotency_key text not null unique,
  created_at      timestamptz not null default now(),
  paid_at         timestamptz,
  delivered_at    timestamptz
);
create index orders_buyer_idx on public.orders (buyer_wallet, created_at desc);
create index orders_provider_idx on public.orders (provider_id, created_at desc);

create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references public.orders (id) on delete cascade,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  provider_id uuid not null references public.providers (id) on delete cascade,
  buyer_wallet text not null,
  rating      int not null check (rating between 1 and 5),
  body        text not null default '' check (char_length(body) <= 600),
  created_at  timestamptz not null default now()
);
create index reviews_listing_idx on public.reviews (listing_id, created_at desc);

create table public.follows (
  wallet      text not null,
  provider_id uuid not null references public.providers (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (wallet, provider_id)
);

create table public.collections (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  title       text not null check (char_length(title) between 2 and 80),
  description text not null default '' check (char_length(description) <= 400),
  listing_ids uuid[] not null default '{}',
  position    int not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['listings','orders','reviews','follows','collections'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Listing photos and app logos are public images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 3145728, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.bump_listing_views(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.listings set views = views + 1 where id = p_id;
$$;
revoke execute on function public.bump_listing_views(uuid) from public, anon, authenticated;
