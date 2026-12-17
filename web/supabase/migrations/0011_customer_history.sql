-- Cuadrix: customer history.
--   * customers.source   where the customer came from (referral, Facebook...)
--   * customer_notes     short dated notes ("called, wants to start in March")
-- Safe to run more than once.

alter table public.customers add column if not exists source text not null default ''
  check (source in ('', 'referral', 'repeat', 'facebook', 'google', 'nextdoor', 'sign', 'other'));

create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists customer_notes_customer_idx on public.customer_notes (customer_id, created_at desc);

alter table public.customer_notes enable row level security;

drop policy if exists "managers read customer notes" on public.customer_notes;
create policy "managers read customer notes" on public.customer_notes
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers add customer notes" on public.customer_notes;
create policy "managers add customer notes" on public.customer_notes
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.customers c
                where c.id = customer_id and c.business_id = customer_notes.business_id)
  );
drop policy if exists "managers delete customer notes" on public.customer_notes;
create policy "managers delete customer notes" on public.customer_notes
  for delete to authenticated using (public.is_manager(business_id));

revoke all on public.customer_notes from anon;
grant select, insert, delete on public.customer_notes to authenticated;
grant select on public.customer_notes to service_role;
