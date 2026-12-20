-- ============================================================
-- 0022: crew time clock (Dec 20 2026).
--
-- One row per shift: when someone clocked in and out, on which job, and
-- where (the phone's location, if they allowed it). Crew members clock
-- themselves in from "Mi día"; the owner or office can clock in anyone
-- (also people without the app) and fix times. Hours x pay per hour
-- (crew_members.hourly_cents) feed payroll and profit per job.
-- Needs 0021. Run once in Supabase -> SQL Editor (production and cuadrix-test).
-- Safe to run more than once.
-- ============================================================

create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  crew_member_id uuid not null references public.crew_members (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  in_lat double precision, in_lng double precision, in_accuracy real,
  out_lat double precision, out_lng double precision, out_accuracy real,
  -- 'self' = the crew member on their phone; 'manager' = added or fixed by the owner or office.
  source text not null default 'self' check (source in ('self', 'manager')),
  note text not null default '' check (length(note) <= 300),
  created_at timestamptz not null default now(),
  check (clock_out is null or clock_out > clock_in)
);
create index if not exists time_entries_business_idx on public.time_entries (business_id, clock_in desc);
create index if not exists time_entries_member_idx on public.time_entries (crew_member_id, clock_in desc);
create index if not exists time_entries_job_idx on public.time_entries (job_id);
-- One open shift per person.
create unique index if not exists time_entries_one_open_idx on public.time_entries (crew_member_id) where clock_out is null;

alter table public.time_entries enable row level security;

drop policy if exists "read time entries" on public.time_entries;
create policy "read time entries" on public.time_entries
  for select to authenticated using (
    public.is_manager(business_id)
    or exists (select 1 from public.crew_members m where m.id = crew_member_id and m.user_id = auth.uid() and m.active)
  );
drop policy if exists "managers add time entries" on public.time_entries;
create policy "managers add time entries" on public.time_entries
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.crew_members m where m.id = crew_member_id and m.business_id = time_entries.business_id)
    and (job_id is null or exists (select 1 from public.jobs j where j.id = job_id and j.business_id = time_entries.business_id))
  );
drop policy if exists "managers update time entries" on public.time_entries;
create policy "managers update time entries" on public.time_entries
  for update to authenticated using (public.is_manager(business_id)) with check (public.is_manager(business_id));
drop policy if exists "managers delete time entries" on public.time_entries;
create policy "managers delete time entries" on public.time_entries
  for delete to authenticated using (public.is_manager(business_id));

revoke all on public.time_entries from anon;
grant select, insert, update, delete on public.time_entries to authenticated;
grant all on public.time_entries to service_role;
