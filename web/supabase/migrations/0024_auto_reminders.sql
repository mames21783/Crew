-- ============================================================
-- 0024: automatic reminders by WhatsApp (Dec 20 2026).
--
-- Each morning Cuadrix writes, from the Cuadrix WhatsApp number and in the
-- customer's language, to customers who:
--   * haven't answered an estimate (after 3 days, at most 2 reminders),
--   * haven't paid an invoice (after 5 days, at most 3 reminders),
--   * have a job tomorrow (one reminder the day before).
-- Each kind is switched on by the owner in Ajustes. reminder_log keeps
-- every reminder so nobody gets the same one twice.
-- Needs 0016 (WhatsApp inbox) and 0021 (jobs). Run once in Supabase ->
-- SQL Editor (production and cuadrix-test). Safe to run more than once.
-- ============================================================

create table if not exists public.reminder_settings (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  estimates boolean not null default false,
  invoices boolean not null default false,
  appointments boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.reminder_log (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null check (kind in ('estimate', 'invoice', 'appointment', 'review')),
  ref_id uuid not null,
  step integer not null default 1 check (step between 1 and 10),
  ok boolean not null default true,
  error text not null default '',
  sent_at timestamptz not null default now(),
  unique (kind, ref_id, step)
);
create index if not exists reminder_log_business_idx on public.reminder_log (business_id, sent_at desc);

alter table public.reminder_settings enable row level security;
alter table public.reminder_log enable row level security;

drop policy if exists "managers read reminder settings" on public.reminder_settings;
create policy "managers read reminder settings" on public.reminder_settings
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers add reminder settings" on public.reminder_settings;
create policy "managers add reminder settings" on public.reminder_settings
  for insert to authenticated with check (public.is_manager(business_id));
drop policy if exists "managers change reminder settings" on public.reminder_settings;
create policy "managers change reminder settings" on public.reminder_settings
  for update to authenticated using (public.is_manager(business_id)) with check (public.is_manager(business_id));

drop policy if exists "managers read reminder log" on public.reminder_log;
create policy "managers read reminder log" on public.reminder_log
  for select to authenticated using (public.is_manager(business_id));

revoke all on public.reminder_settings, public.reminder_log from anon, authenticated;
grant select, insert, update on public.reminder_settings to authenticated;
grant select on public.reminder_log to authenticated;
grant all on public.reminder_settings, public.reminder_log to service_role;
