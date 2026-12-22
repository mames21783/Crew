-- ============================================================
-- 0026: paperwork reminders and 1099 totals (Dec 20 2026).
--
-- business_papers: the owner's license, insurance, permits and other papers
-- with their expiration date. Cuadrix warns the owner on WhatsApp 30 days and
-- 7 days before one expires, and once when it has expired (reminder_log kind
-- 'paperwork', ref_id = paper id, step 1/2/3).
-- crew_members gets two answers for 1099 time: is this person on payroll
-- (employee, gets a W-2) or a contractor, and is their W-9 on file.
-- Needs 0021 and 0024. Run once in Supabase -> SQL Editor (production and
-- cuadrix-test). Safe to run more than once.
-- ============================================================

create table if not exists public.business_papers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null default 'other'
    check (kind in ('license', 'insurance', 'workers_comp', 'vehicle', 'permit', 'certification', 'tax', 'other')),
  name text not null check (length(name) between 1 and 120),
  number text not null default '' check (length(number) <= 80),
  expires_on date,
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists business_papers_business_idx on public.business_papers (business_id, expires_on);

alter table public.business_papers enable row level security;
drop policy if exists "managers read papers" on public.business_papers;
create policy "managers read papers" on public.business_papers
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers add papers" on public.business_papers;
create policy "managers add papers" on public.business_papers
  for insert to authenticated with check (public.is_manager(business_id));
drop policy if exists "managers change papers" on public.business_papers;
create policy "managers change papers" on public.business_papers
  for update to authenticated using (public.is_manager(business_id)) with check (public.is_manager(business_id));
drop policy if exists "managers delete papers" on public.business_papers;
create policy "managers delete papers" on public.business_papers
  for delete to authenticated using (public.is_manager(business_id));

revoke all on public.business_papers from anon, authenticated;
grant select, insert, update, delete on public.business_papers to authenticated;
grant all on public.business_papers to service_role;

alter table public.crew_members add column if not exists employee boolean not null default false;
alter table public.crew_members add column if not exists w9_on_file boolean not null default false;

alter table public.reminder_log drop constraint if exists reminder_log_kind_check;
alter table public.reminder_log add constraint reminder_log_kind_check
  check (kind in ('estimate', 'invoice', 'appointment', 'review', 'paperwork'));

-- When the owner changes a paper's date, its old warnings are forgotten so the new date gets its own.
drop policy if exists "managers clear paperwork warnings" on public.reminder_log;
create policy "managers clear paperwork warnings" on public.reminder_log
  for delete to authenticated using (kind = 'paperwork' and public.is_manager(business_id));
grant delete on public.reminder_log to authenticated;
