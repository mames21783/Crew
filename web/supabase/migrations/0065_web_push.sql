-- ============================================================
-- 0065: alerts on the phone for the app on the home screen (Dec 30 2026).
--
-- The store app's notifications (0050) also work now for Cuadrix added to the home screen,
-- with the web's own push: no store, no account and no cost.
--   * push_devices  platform "web": the token is the phone's push address, with the two keys
--                   that lock each message so only that phone can read it.
--   * push_keys     Cuadrix's own key pair for sending. The server makes it by itself the
--                   first time, so there is nothing to set up. One row, ever.
-- Written and read only by the server (service role), so no owner policies.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.push_devices drop constraint if exists push_devices_platform_check;
alter table public.push_devices add constraint push_devices_platform_check check (platform in ('ios', 'android', 'web'));
alter table public.push_devices
  add column if not exists p256dh text not null default '' check (length(p256dh) <= 200),
  add column if not exists auth_key text not null default '' check (length(auth_key) <= 100);

create table if not exists public.push_keys (
  id boolean primary key default true check (id),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);

alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;
grant all on public.push_keys to service_role;
