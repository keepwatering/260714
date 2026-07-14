create table if not exists public.lotto_draws (
  id bigserial primary key,
  games jsonb not null,
  game_count integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists lotto_draws_created_at_idx
  on public.lotto_draws (created_at desc);
