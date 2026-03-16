-- Run this in Supabase SQL Editor

alter table public.bets add column parent_bet_id uuid references public.bets(id);

alter table public.bets drop constraint bets_status_check;
alter table public.bets add constraint bets_status_check
  check (status in (
    'pending', 'active', 'won', 'lost', 'declined',
    'claiming', 'disputed',
    'don_pending', 'don_declined'
  ));
