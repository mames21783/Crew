-- Cuadrix: each estimate's title, message and lines in both Spanish and English,
-- so the owner reads it in the app's language and the customer reads it in theirs.
-- { "es": { "title", "message", "lines": [...] }, "en": { ... } }, lines by position.
-- Invoices made from an estimate use its texts. Safe to run more than once.
create table if not exists public.estimate_texts (
  estimate_id uuid primary key references public.estimates (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  texts jsonb not null default '{}'::jsonb
    check (jsonb_typeof(texts) = 'object' and pg_column_size(texts) < 200000),
  updated_at timestamptz not null default now()
);

alter table public.estimate_texts enable row level security;

drop policy if exists "managers read estimate texts" on public.estimate_texts;
create policy "managers read estimate texts" on public.estimate_texts
  for select to authenticated using (public.is_manager(business_id));

drop policy if exists "managers add estimate texts" on public.estimate_texts;
create policy "managers add estimate texts" on public.estimate_texts
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.estimates e where e.id = estimate_id and e.business_id = estimate_texts.business_id)
  );

drop policy if exists "managers update estimate texts" on public.estimate_texts;
create policy "managers update estimate texts" on public.estimate_texts
  for update to authenticated
  using (public.is_manager(business_id))
  with check (
    public.is_manager(business_id)
    and exists (select 1 from public.estimates e where e.id = estimate_id and e.business_id = estimate_texts.business_id)
  );

revoke all on public.estimate_texts from anon;
grant select, insert, update on public.estimate_texts to authenticated;
-- Admin mode (Cuadrix support) reads with the server key; new tables are not granted to it on their own.
grant all on public.estimate_texts to service_role;
