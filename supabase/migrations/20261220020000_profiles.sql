-- People's public profile: one per wallet, created right after the first sign-in.
create table public.profiles (
  wallet text primary key,
  name text not null check (char_length(name) between 1 and 50),
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
