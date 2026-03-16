-- ============================================================
-- BetMe — Supabase Schema
-- Paste this entire file into Supabase SQL Editor and run it.
-- ============================================================

-- 1. PROFILES (extends auth.users)
create table public.profiles (
  id            uuid references auth.users(id) on delete cascade primary key,
  username      text unique not null,
  display_name  text not null,
  balance       numeric(10,2) not null default 1000.00,
  created_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "profiles_select" on public.profiles for select using (true);
create policy "profiles_insert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update" on public.profiles for update using (auth.uid() = id);

-- Auto-create profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 2. FRIENDS
create table public.friends (
  id            uuid default gen_random_uuid() primary key,
  requester_id  uuid not null references public.profiles(id) on delete cascade,
  addressee_id  uuid not null references public.profiles(id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at    timestamptz not null default now(),
  unique(requester_id, addressee_id)
);

alter table public.friends enable row level security;
create policy "friends_select" on public.friends for select
  using (auth.uid() = requester_id or auth.uid() = addressee_id);
create policy "friends_insert" on public.friends for insert
  with check (auth.uid() = requester_id);
create policy "friends_update" on public.friends for update
  using (auth.uid() = addressee_id);
create policy "friends_delete" on public.friends for delete
  using (auth.uid() = requester_id or auth.uid() = addressee_id);


-- 3. BETS
create table public.bets (
  id            uuid default gen_random_uuid() primary key,
  creator_id    uuid not null references public.profiles(id) on delete cascade,
  opponent_id   uuid not null references public.profiles(id) on delete cascade,
  market_id     text,
  market_title  text not null,
  market_yes    int,
  market_price  text,
  creator_side  text not null check (creator_side in ('YES', 'NO')),
  stake         numeric(10,2) not null,
  message       text,
  source        text not null default 'kalshi' check (source in ('kalshi', 'custom')),
  status        text not null default 'pending'
                  check (status in ('pending', 'active', 'won', 'lost', 'declined')),
  winner_id     uuid references public.profiles(id),
  created_at    timestamptz not null default now()
);

alter table public.bets enable row level security;
create policy "bets_select" on public.bets for select
  using (auth.uid() = creator_id or auth.uid() = opponent_id);
create policy "bets_insert" on public.bets for insert
  with check (auth.uid() = creator_id);
create policy "bets_update" on public.bets for update
  using (auth.uid() = creator_id or auth.uid() = opponent_id);


-- 4. REALTIME — enable for incoming bets + friend requests
alter publication supabase_realtime add table public.bets;
alter publication supabase_realtime add table public.friends;
