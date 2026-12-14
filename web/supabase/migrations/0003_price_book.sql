-- Cuadrix: each business's own material prices and calculator settings.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Both start empty; the app fills in starting estimates until the owner
-- saves their own numbers.

alter table public.businesses
  add column price_book jsonb not null default '{}'::jsonb
    check (jsonb_typeof(price_book) = 'object' and pg_column_size(price_book) < 16000),
  add column calc_settings jsonb not null default '{}'::jsonb
    check (jsonb_typeof(calc_settings) = 'object' and pg_column_size(calc_settings) < 8000);
