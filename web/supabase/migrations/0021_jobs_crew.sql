-- ============================================================
-- 0021: jobs, the schedule ("Mi día") and the crew (Dec 20 2026).
--
--   * crew_members  the owner's team roster. A worker can be on the roster
--                   without the app (name only, for assigning jobs and, later,
--                   the time clock). When they accept an invite link, user_id
--                   is filled and they get a business_members row.
--   * jobs          work on the calendar: a day, an optional start time,
--                   an address, the customer, the estimate it came from.
--   * job_crew      who is going to each job.
--
-- Crew members (crew_lead, worker) only read the jobs they are assigned to.
-- Their status changes ("Empecé", "Terminé") go through the server.
-- Run once in Supabase -> SQL Editor (production and cuadrix-test).
-- Safe to run more than once.
-- ============================================================

create table if not exists public.crew_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  phone text not null default '' check (length(phone) <= 40),
  role text not null default 'worker' check (role in ('office', 'crew_lead', 'worker')),
  -- Pay per hour in cents, for the time clock and job costs. 0 = not set.
  hourly_cents integer not null default 0 check (hourly_cents between 0 and 100000),
  -- Filled when the person accepts the invite and signs in.
  user_id uuid references auth.users (id) on delete set null,
  invite_token text unique,
  invited_at timestamptz,
  joined_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists crew_members_business_idx on public.crew_members (business_id, active);
create unique index if not exists crew_members_user_idx on public.crew_members (business_id, user_id) where user_id is not null;

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  estimate_id uuid references public.estimates (id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 160),
  address text not null default '' check (length(address) <= 300),
  day date not null,
  start_time time,
  -- How many days the job takes (1 = one day). Multi-day jobs show on each day.
  days integer not null default 1 check (days between 1 and 60),
  notes text not null default '' check (length(notes) <= 2000),
  status text not null default 'scheduled' check (status in ('scheduled', 'started', 'done', 'canceled')),
  -- What the job was sold for, copied from the estimate (for profit per job).
  quoted_cents bigint not null default 0 check (quoted_cents >= 0),
  started_at timestamptz,
  finished_at timestamptz,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists jobs_business_day_idx on public.jobs (business_id, day);
create index if not exists jobs_customer_idx on public.jobs (customer_id);
create index if not exists jobs_estimate_idx on public.jobs (estimate_id);

create table if not exists public.job_crew (
  job_id uuid not null references public.jobs (id) on delete cascade,
  crew_member_id uuid not null references public.crew_members (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  primary key (job_id, crew_member_id)
);
create index if not exists job_crew_member_idx on public.job_crew (crew_member_id);

-- True when the signed-in person is on the crew of this job.
create or replace function public.on_job_crew(target_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.job_crew jc
    join public.crew_members cm on cm.id = jc.crew_member_id
    where jc.job_id = target_job and cm.user_id = auth.uid() and cm.active
  );
$$;
revoke all on function public.on_job_crew(uuid) from public;
grant execute on function public.on_job_crew(uuid) to authenticated;

alter table public.crew_members enable row level security;
alter table public.jobs enable row level security;
alter table public.job_crew enable row level security;

-- Roster: managers see and change it; a crew member sees their own row.
drop policy if exists "managers read crew" on public.crew_members;
create policy "managers read crew" on public.crew_members
  for select to authenticated using (public.is_manager(business_id) or user_id = auth.uid());
drop policy if exists "managers add crew" on public.crew_members;
create policy "managers add crew" on public.crew_members
  for insert to authenticated with check (public.is_manager(business_id));
drop policy if exists "managers update crew" on public.crew_members;
create policy "managers update crew" on public.crew_members
  for update to authenticated using (public.is_manager(business_id)) with check (public.is_manager(business_id));
drop policy if exists "managers delete crew" on public.crew_members;
create policy "managers delete crew" on public.crew_members
  for delete to authenticated using (public.is_manager(business_id));

-- Jobs: managers see and change all; crew see only the jobs they are on.
drop policy if exists "read jobs" on public.jobs;
create policy "read jobs" on public.jobs
  for select to authenticated using (public.is_manager(business_id) or public.on_job_crew(id));
drop policy if exists "managers add jobs" on public.jobs;
create policy "managers add jobs" on public.jobs
  for insert to authenticated with check (
    public.is_manager(business_id)
    and (customer_id is null or exists (select 1 from public.customers c where c.id = customer_id and c.business_id = jobs.business_id))
    and (estimate_id is null or exists (select 1 from public.estimates e where e.id = estimate_id and e.business_id = jobs.business_id))
  );
drop policy if exists "managers update jobs" on public.jobs;
create policy "managers update jobs" on public.jobs
  for update to authenticated using (public.is_manager(business_id)) with check (
    public.is_manager(business_id)
    and (customer_id is null or exists (select 1 from public.customers c where c.id = customer_id and c.business_id = jobs.business_id))
    and (estimate_id is null or exists (select 1 from public.estimates e where e.id = estimate_id and e.business_id = jobs.business_id))
  );
drop policy if exists "managers delete jobs" on public.jobs;
create policy "managers delete jobs" on public.jobs
  for delete to authenticated using (public.is_manager(business_id));

drop policy if exists "read job crew" on public.job_crew;
create policy "read job crew" on public.job_crew
  for select to authenticated using (public.is_manager(business_id) or public.on_job_crew(job_id));
drop policy if exists "managers add job crew" on public.job_crew;
create policy "managers add job crew" on public.job_crew
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.jobs j where j.id = job_id and j.business_id = job_crew.business_id)
    and exists (select 1 from public.crew_members m where m.id = crew_member_id and m.business_id = job_crew.business_id)
  );
drop policy if exists "managers remove job crew" on public.job_crew;
create policy "managers remove job crew" on public.job_crew
  for delete to authenticated using (public.is_manager(business_id));

revoke all on public.crew_members, public.jobs, public.job_crew from anon;
grant select, insert, update, delete on public.crew_members, public.jobs, public.job_crew to authenticated;
grant all on public.crew_members, public.jobs, public.job_crew to service_role;

-- ------------------------------------------------------------
-- Crew members are now members of the business, so every "any member can
-- read" rule is narrowed to owners and office (is_manager). Crew still see
-- the customers of the jobs they are on (name, phone, address for Mi día).
-- Their business's name comes through the server, not this table.
-- ------------------------------------------------------------
drop policy if exists "members read business" on public.businesses;
create policy "members read business" on public.businesses
  for select to authenticated using (public.is_manager(id));

drop policy if exists "members read customers" on public.customers;
create policy "members read customers" on public.customers
  for select to authenticated using (
    public.is_manager(business_id)
    or exists (select 1 from public.jobs j where j.customer_id = customers.id and public.on_job_crew(j.id))
  );

drop policy if exists "members read plan" on public.subscriptions;
create policy "members read plan" on public.subscriptions
  for select to authenticated using (public.is_manager(business_id));

drop policy if exists "members read own tickets" on public.support_tickets;
create policy "members read own tickets" on public.support_tickets
  for select to authenticated using (public.is_manager(business_id));

drop policy if exists "members write tickets" on public.support_tickets;
create policy "members write tickets" on public.support_tickets
  for insert to authenticated with check (
    public.is_manager(business_id) and created_by = (select auth.uid())
  );

do $$ begin
  if to_regclass('public.referral_codes') is not null then
    drop policy if exists "members refer friends" on public.referrals;
    create policy "members refer friends" on public.referrals
      for insert to authenticated with check (
        public.is_manager(referrer_business_id) and created_by = (select auth.uid()) and source = 'form'
      );
    drop policy if exists "members read own code" on public.referral_codes;
    create policy "members read own code" on public.referral_codes
      for select to authenticated using (public.is_manager(business_id));
    drop policy if exists "members read own referrals" on public.referrals;
    create policy "members read own referrals" on public.referrals
      for select to authenticated using (public.is_manager(referrer_business_id));
    drop policy if exists "members read own credits" on public.referral_credits;
    create policy "members read own credits" on public.referral_credits
      for select to authenticated using (public.is_manager(business_id));
  end if;
  -- 0035 (problem reports) may already be run in production; narrow it too if so.
  if to_regclass('public.problem_reports') is not null then
    drop policy if exists "members read own problem reports" on public.problem_reports;
    create policy "members read own problem reports" on public.problem_reports
      for select to authenticated using (business_id is not null and public.is_manager(business_id));
  end if;
  if to_regclass('public.switch_offers') is not null then
    drop policy if exists "members read own switch offer" on public.switch_offers;
    create policy "members read own switch offer" on public.switch_offers
      for select to authenticated using (public.is_manager(business_id));
  end if;
end $$;
