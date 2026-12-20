-- ============================================================
-- 0042: answer Google reviews from Cuadrix (Michael, Dec 20 2026).
--
-- The owner connects their Google Business Profile once (Google sign-in),
-- then reads their reviews in Spanish and replies in Spanish; Cuadrix posts
-- the reply in the reviewer's language after the owner taps "Publicar".
--
--   * platform_settings.google_reviews_open  the founder's switch (HQ ->
--     Settings). Off until Google approves Cuadrix's API access.
--   * google_connections  one per business: the Google refresh token
--     (encrypted by the server, never readable by owners' browsers) and
--     which Business Profile location to use.
--   * review_replies  what the owner wrote and what was posted, for HQ and
--     support. Google's own review text is never stored (Google's API rules).
--
-- Written only by the server (service role). Runs by itself on merge.
-- Safe to run twice.
-- ============================================================

alter table public.platform_settings add column if not exists google_reviews_open boolean not null default false;

create table if not exists public.google_connections (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  refresh_token_enc text not null,
  account_name text not null default '',
  location_name text not null default '',
  location_title text not null default '',
  connected_by uuid references auth.users (id) on delete set null,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint google_connections_account_check check (account_name = '' or account_name ~ '^accounts/[0-9]+$'),
  constraint google_connections_location_check check (location_name = '' or location_name ~ '^locations/[0-9]+$')
);

alter table public.google_connections enable row level security;
revoke all on public.google_connections from anon, authenticated;
grant all on public.google_connections to service_role;

create table if not exists public.review_replies (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  review_name text not null check (length(review_name) <= 300),
  written text not null check (length(written) <= 4096),
  posted text not null check (length(posted) <= 4096),
  lang text not null default '' check (length(lang) <= 8),
  sent_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists review_replies_business_idx on public.review_replies (business_id, created_at desc);

alter table public.review_replies enable row level security;
revoke all on public.review_replies from anon, authenticated;
grant all on public.review_replies to service_role;
