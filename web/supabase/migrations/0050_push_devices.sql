-- ============================================================
-- 0050: push notifications for the App Store / Google Play app (Dec 20 2026).
--
--   * push_devices  one row per phone that said yes to notifications in the
--                   store app. The token is Apple's (ios) or Firebase's (android).
--                   A sign-out on that phone removes its row; a token Apple or
--                   Google says is dead is removed when a send fails.
--
-- Written and read only by the server (service role), so no owner policies.
-- 0043 is Google reviews; 0044-0049 left free for threads already running.
-- ============================================================

create table if not exists public.push_devices (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (length(token) between 10 and 4096),
  platform text not null check (platform in ('ios', 'android')),
  user_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete cascade,
  lang text not null default 'es' check (lang in ('es', 'en')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists push_devices_business_idx on public.push_devices (business_id);
create index if not exists push_devices_user_idx on public.push_devices (user_id);

alter table public.push_devices enable row level security;

grant all on public.push_devices to service_role;
