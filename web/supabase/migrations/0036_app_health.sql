-- ============================================================
-- 0036: keeping an eye on the app and the owners (Michael, Dec 20 2026).
--
--   * app_errors         crashes the app catches by itself (phone or server),
--                        one row per kind of error, with a count. HQ -> Errors.
--   * business_activity  when someone last opened the app, per business.
--                        Feeds the "quiet owner" alert to Michael.
--   * business_prefs     owner choices kept by the server (Monday summary on/off).
--   * weekly_summaries   one row per business per week, so the Monday
--                        WhatsApp summary is never sent twice.
--
-- All written only by the server (service role). Owners can read their own prefs.
-- Run once in Supabase -> SQL Editor (production and cuadrix-test).
-- ============================================================

-- ---------------------------------------------------------------
-- Errors
-- ---------------------------------------------------------------
create table if not exists public.app_errors (
  id uuid primary key default gen_random_uuid(),
  -- Same error, same fingerprint: counted, not repeated.
  fingerprint text not null unique check (length(fingerprint) between 1 and 80),
  source text not null check (source in ('phone', 'server')),
  message text not null default '' check (length(message) <= 1000),
  stack text not null default '' check (length(stack) <= 4000),
  path text not null default '' check (length(path) <= 500),
  digest text not null default '' check (length(digest) <= 100),
  device text not null default '' check (length(device) <= 200),
  business_id uuid references public.businesses (id) on delete set null,
  count integer not null default 1,
  -- new: not looked at. fixed: Michael fixed it (comes back to new if it happens again). ignored: noise.
  status text not null default 'new' check (status in ('new', 'fixed', 'ignored')),
  alerted_at timestamptz,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create index if not exists app_errors_status_idx on public.app_errors (status, last_seen desc);

alter table public.app_errors enable row level security;
revoke all on public.app_errors from anon, authenticated;
grant all on public.app_errors to service_role;

-- Adds one occurrence. Returns true when this kind of error is new (or came back after "fixed").
create or replace function public.log_app_error(
  p_fingerprint text, p_source text, p_message text, p_stack text, p_path text,
  p_digest text, p_device text, p_business_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  was_status text;
begin
  select status into was_status from public.app_errors where fingerprint = p_fingerprint for update;
  if not found then
    insert into public.app_errors (fingerprint, source, message, stack, path, digest, device, business_id)
    values (p_fingerprint, p_source, left(coalesce(p_message, ''), 1000), left(coalesce(p_stack, ''), 4000),
            left(coalesce(p_path, ''), 500), left(coalesce(p_digest, ''), 100), left(coalesce(p_device, ''), 200), p_business_id)
    on conflict (fingerprint) do update set count = public.app_errors.count + 1, last_seen = now();
    return true;
  end if;
  update public.app_errors set
    count = count + 1,
    last_seen = now(),
    path = left(coalesce(nullif(p_path, ''), path), 500),
    device = left(coalesce(nullif(p_device, ''), device), 200),
    business_id = coalesce(p_business_id, business_id),
    status = case when status = 'fixed' then 'new' else status end
  where fingerprint = p_fingerprint;
  return was_status = 'fixed';
end;
$$;

revoke all on function public.log_app_error(text, text, text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.log_app_error(text, text, text, text, text, text, text, uuid) to service_role;

-- ---------------------------------------------------------------
-- When the app was last opened, per business
-- ---------------------------------------------------------------
create table if not exists public.business_activity (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  -- When Michael was told this owner went quiet. Cleared when they come back.
  quiet_alerted_at timestamptz
);

alter table public.business_activity enable row level security;
revoke all on public.business_activity from anon, authenticated;
grant all on public.business_activity to service_role;

-- ---------------------------------------------------------------
-- Owner choices and the Monday summary log
-- ---------------------------------------------------------------
create table if not exists public.business_prefs (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  weekly_summary boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.business_prefs enable row level security;
drop policy if exists "members read own prefs" on public.business_prefs;
create policy "members read own prefs" on public.business_prefs
  for select to authenticated using (public.is_member(business_id));
revoke all on public.business_prefs from anon, authenticated;
grant select on public.business_prefs to authenticated;
grant all on public.business_prefs to service_role;

create table if not exists public.weekly_summaries (
  business_id uuid not null references public.businesses (id) on delete cascade,
  week_of date not null,
  status text not null default 'sent' check (length(status) <= 40),
  created_at timestamptz not null default now(),
  primary key (business_id, week_of)
);

alter table public.weekly_summaries enable row level security;
revoke all on public.weekly_summaries from anon, authenticated;
grant all on public.weekly_summaries to service_role;
