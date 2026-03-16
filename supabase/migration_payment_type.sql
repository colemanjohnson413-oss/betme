-- Run this in Supabase SQL Editor

alter table public.bets
  add column payment_type text not null default 'escrow'
  check (payment_type in ('escrow', 'on_result'));
