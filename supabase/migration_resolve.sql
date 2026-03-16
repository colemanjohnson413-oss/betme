-- Run this in Supabase SQL Editor after the initial schema.sql

-- Add resolution columns to bets
alter table public.bets add column claimed_winner_id uuid references public.profiles(id);
alter table public.bets add column claimed_at timestamptz;

-- Expand the status constraint to include new states
alter table public.bets drop constraint bets_status_check;
alter table public.bets add constraint bets_status_check
  check (status in ('pending', 'active', 'won', 'lost', 'declined', 'claiming', 'disputed'));
