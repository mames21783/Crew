-- Cuadrix: the founder's operating system.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run (after 0006).
--
-- Adds what Cuadrix itself needs to run as a business:
--   * subscriptions      each owner's monthly plan (Solo, Cuadrilla, Empresa) through Stripe
--   * billing_payments   every plan payment Stripe collects, for revenue reports
--   * usage_events       what each owner's AI drafts and voice notes cost Cuadrix
--   * support_tickets    owners write to Cuadrix from the app; the founder answers
--   * founder_notes      the founder's private notes on each owner
--   * founder_tasks      the founder's own to-do list
--   * platform_expenses  Cuadrix's own bills (hosting, phone numbers, ads...)
--   * platform_settings  switches the founder controls (plan sign-ups, announcements)
--
-- Owners can read their own plan and support messages and write new support
-- messages. Everything else is written only by the server with the secret
-- key, and read only on the founder's pages.

-- ---------------------------------------------------------------
-- Switches the founder controls. Exactly one row.
-- ---------------------------------------------------------------
create table public.platform_settings (
  id boolean primary key default true check (id),
  -- Owners can pick a paid plan in the app. Off during the free pilot.
  billing_open boolean not null default false,
  -- How many owners get "founding member" prices for life.
  founding_limit integer not null default 1000 check (founding_limit between 0 and 1000000),
  -- A short message shown on every owner's home screen. Empty = none.
  announcement_es text not null default '' check (length(announcement_es) <= 300),
  announcement_en text not null default '' check (length(announcement_en) <= 300),
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id) values (true);

create trigger platform_settings_touch before update on public.platform_settings
  for each row execute function public.touch_updated_at();

alter table public.platform_settings enable row level security;
create policy "signed in read settings" on public.platform_settings
  for select to authenticated using (true);
revoke all on public.platform_settings from anon, authenticated;
grant select on public.platform_settings to authenticated;

-- ---------------------------------------------------------------
-- Each business's Cuadrix plan.
-- No row means the business is on the free pilot.
-- ---------------------------------------------------------------
create table public.subscriptions (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  plan text not null default 'pilot' check (plan in ('pilot', 'solo', 'cuadrilla', 'empresa')),
  -- pilot: free, never charged. comped: the founder gave a paid plan for free.
  -- The rest are Stripe's own subscription statuses.
  status text not null default 'pilot' check (status in (
    'pilot', 'comped', 'incomplete', 'incomplete_expired', 'trialing', 'active',
    'past_due', 'unpaid', 'canceled', 'paused')),
  -- What the owner pays each month, in cents (their locked price).
  price_cents integer not null default 0 check (price_cents >= 0),
  -- 1, 2, 3... for the first owners who pay. Founding members keep their price for life.
  founding_number integer unique,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  started_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

alter table public.subscriptions enable row level security;
create policy "members read plan" on public.subscriptions
  for select to authenticated using (public.is_member(business_id));
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

-- Give a business the next founding-member number, if any are left.
-- Called by the server when a business first pays. Safe to call twice.
create function public.claim_founding_number(p_business uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim integer;
  current_number integer;
  next_number integer;
begin
  -- One at a time, so two owners never get the same number.
  perform 1 from public.platform_settings where id for update;
  select founding_number into current_number from public.subscriptions where business_id = p_business;
  if current_number is not null then
    return current_number;
  end if;
  select founding_limit into lim from public.platform_settings where id;
  select coalesce(max(founding_number), 0) + 1 into next_number from public.subscriptions;
  if next_number > coalesce(lim, 0) then
    return null;
  end if;
  update public.subscriptions set founding_number = next_number
  where business_id = p_business and founding_number is null;
  return next_number;
end;
$$;

revoke all on function public.claim_founding_number(uuid) from public, anon, authenticated;
grant execute on function public.claim_founding_number(uuid) to service_role;

-- ---------------------------------------------------------------
-- Plan payments Stripe collected (one row per paid Stripe invoice).
-- ---------------------------------------------------------------
create table public.billing_payments (
  stripe_invoice_id text primary key,
  business_id uuid references public.businesses (id) on delete set null,
  plan text not null default '',
  amount_cents integer not null,
  paid_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index billing_payments_paid_idx on public.billing_payments (paid_at desc);
create index billing_payments_business_idx on public.billing_payments (business_id);

alter table public.billing_payments enable row level security;
revoke all on public.billing_payments from anon, authenticated;

-- ---------------------------------------------------------------
-- What each owner's use of paid services costs Cuadrix.
-- cost_micros is millionths of a dollar, so tiny AI calls still add up right.
-- ---------------------------------------------------------------
create table public.usage_events (
  id bigint generated always as identity primary key,
  business_id uuid references public.businesses (id) on delete set null,
  kind text not null check (kind in ('ai_draft', 'ai_translate', 'ai_other', 'voice', 'sms', 'whatsapp', 'email')),
  -- Tokens for AI, seconds for voice, messages for texts.
  units numeric(14, 2) not null default 0,
  cost_micros bigint not null default 0 check (cost_micros >= 0),
  created_at timestamptz not null default now()
);

create index usage_events_time_idx on public.usage_events (created_at desc);
create index usage_events_business_idx on public.usage_events (business_id, created_at desc);

alter table public.usage_events enable row level security;
revoke all on public.usage_events from anon, authenticated;

-- ---------------------------------------------------------------
-- Support: owners write to Cuadrix from the app.
-- ---------------------------------------------------------------
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  body text not null check (length(trim(body)) between 1 and 4000),
  -- open: waiting for Cuadrix. answered: Cuadrix replied. closed: done.
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  reply text not null default '' check (length(reply) <= 4000),
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index support_tickets_status_idx on public.support_tickets (status, created_at desc);
create index support_tickets_business_idx on public.support_tickets (business_id, created_at desc);

create trigger support_tickets_touch before update on public.support_tickets
  for each row execute function public.touch_updated_at();

alter table public.support_tickets enable row level security;
create policy "members read own tickets" on public.support_tickets
  for select to authenticated using (public.is_member(business_id));
create policy "members write tickets" on public.support_tickets
  for insert to authenticated with check (
    public.is_member(business_id) and created_by = (select auth.uid())
  );
revoke all on public.support_tickets from anon, authenticated;
grant select on public.support_tickets to authenticated;
-- Owners can only write the message itself; replies and status come from Cuadrix.
grant insert (business_id, body) on public.support_tickets to authenticated;

-- ---------------------------------------------------------------
-- The founder's own records. Server only.
-- ---------------------------------------------------------------
create table public.founder_notes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index founder_notes_business_idx on public.founder_notes (business_id, created_at desc);

create table public.founder_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 300),
  due_on date,
  business_id uuid references public.businesses (id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index founder_tasks_open_idx on public.founder_tasks (done_at, due_on);

create table public.platform_expenses (
  id uuid primary key default gen_random_uuid(),
  -- The first day of the month the bill belongs to.
  month date not null check (extract(day from month) = 1),
  category text not null check (category in (
    'hosting', 'database', 'ai', 'voice', 'texting', 'email', 'domains',
    'software', 'marketing', 'legal', 'payroll', 'contractors', 'other')),
  vendor text not null default '' check (length(vendor) <= 120),
  amount_cents integer not null check (amount_cents >= 0),
  note text not null default '' check (length(note) <= 300),
  created_at timestamptz not null default now()
);

create index platform_expenses_month_idx on public.platform_expenses (month desc);

alter table public.founder_notes enable row level security;
alter table public.founder_tasks enable row level security;
alter table public.platform_expenses enable row level security;
revoke all on public.founder_notes, public.founder_tasks, public.platform_expenses from anon, authenticated;

-- ---------------------------------------------------------------
-- Usage totals by month, owner and kind, for the founder dashboard.
-- Server only.
-- ---------------------------------------------------------------
create view public.usage_monthly with (security_invoker = true) as
select date_trunc('month', created_at)::date as month,
       business_id,
       kind,
       count(*)::integer as events,
       sum(units) as units,
       sum(cost_micros)::bigint as cost_micros
from public.usage_events
group by 1, 2, 3;

revoke all on public.usage_monthly from anon, authenticated;

-- ---------------------------------------------------------------
-- Make sure the server's secret key can use the new tables. Some Supabase
-- projects don't grant new tables to service_role on their own.
-- ---------------------------------------------------------------
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
