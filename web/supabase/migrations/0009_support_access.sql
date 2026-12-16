-- Cuadrix: admin mode. The founder can open any owner's app from Cuadrix HQ
-- to help them set up or find a problem. Admin mode can change trades,
-- prices, customers and draft estimates, but never money, banking, the plan
-- or the owner's own details. Every screen opened and every change made is
-- written here, and the owner sees the list in Ajustes -> Ayuda.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run (after 0007).

create table public.support_access_log (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- What Cuadrix looked at or changed, like "/estimates/…" or "changed prices: …".
  path text not null default '' check (length(path) <= 300),
  created_at timestamptz not null default now()
);

create index support_access_log_business_idx on public.support_access_log (business_id, created_at desc);

alter table public.support_access_log enable row level security;

-- Owners and office staff can see every visit to their business.
create policy "managers read support log" on public.support_access_log
  for select to authenticated using (public.is_manager(business_id));

revoke all on public.support_access_log from anon, authenticated;
grant select on public.support_access_log to authenticated;

-- The server's secret key writes the log (some Supabase projects don't grant new tables to it).
grant all on public.support_access_log to service_role;
grant all on all sequences in schema public to service_role;
