-- ============================================================
-- 0051: "Delete my account" inside the app (Apple requires it for the App Store).
--
--   * account_deletion_requests  one row per request. The person is signed out
--                                everywhere at once; Cuadrix deletes their data
--                                within 30 days (pilot agreement promise) and
--                                marks the row done in HQ.
--
-- Written and read only by the server (service role).
-- ============================================================

create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  business_id uuid,
  business_name text not null default '' check (length(business_name) <= 200),
  role text not null default '' check (length(role) <= 20),
  email text not null default '' check (length(email) <= 320),
  phone text not null default '' check (length(phone) <= 40),
  reason text not null default '' check (length(reason) <= 1000),
  requested_at timestamptz not null default now(),
  done_at timestamptz
);

create index if not exists account_deletion_open_idx on public.account_deletion_requests (requested_at) where done_at is null;

alter table public.account_deletion_requests enable row level security;

grant all on public.account_deletion_requests to service_role;
