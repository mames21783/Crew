-- Cuadrix: the owner's own materials and line items, added on "Precios y medidas".
-- A list of { id, pack, name, unit, kind, cents }. Starts empty.
-- Safe to run more than once.
alter table public.businesses
  add column if not exists custom_items jsonb not null default '[]'::jsonb;

alter table public.businesses drop constraint if exists businesses_custom_items_check;
alter table public.businesses add constraint businesses_custom_items_check
  check (jsonb_typeof(custom_items) = 'array' and pg_column_size(custom_items) < 100000);
