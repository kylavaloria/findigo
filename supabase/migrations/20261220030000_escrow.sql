-- Services can hold the buyer's payment in a Trustless Work escrow (testnet USDC)
-- until the buyer confirms delivery. The USDC amount is fixed at checkout from the
-- listing's XLM price and the Reflector XLM/USD price.
alter table public.listings add column escrow boolean not null default false;

alter table public.orders
  add column method text not null default 'direct' check (method in ('direct', 'escrow')),
  add column amount_usdc numeric(14, 2),
  add column usd_per_xlm numeric(18, 7),
  add column escrow_id text,
  add column escrow_status text check (escrow_status in ('created', 'funded', 'released', 'disputed', 'resolved')),
  add column escrow_step text,
  add column escrow_txs jsonb not null default '[]'::jsonb;
