-- ============================================================
-- 0042: pay by the day (Dec 20 2026).
--
-- Many trade crews are paid a fixed amount per day, not per hour. Each team
-- member is now paid "hourly" (hourly_cents, as before) or "daily" (day_cents
-- for each day they clock in). Hours, profit per job, the payroll file and the
-- 1099 totals use it. Needs 0021. Safe to run more than once.
-- ============================================================

alter table public.crew_members add column if not exists pay_type text not null default 'hourly';
alter table public.crew_members add column if not exists day_cents bigint not null default 0;

alter table public.crew_members drop constraint if exists crew_members_pay_type_check;
alter table public.crew_members add constraint crew_members_pay_type_check check (pay_type in ('hourly', 'daily'));
alter table public.crew_members drop constraint if exists crew_members_day_cents_check;
alter table public.crew_members add constraint crew_members_day_cents_check check (day_cents between 0 and 500000);
