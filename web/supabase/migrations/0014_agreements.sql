-- Cuadrix: the pilot agreement, signed on the phone.
-- The owner reads the agreement in the app, agrees to sign electronically,
-- initials the key parts and signs (typed name, plus a drawn signature if
-- they want). Cuadrix then counter-signs from Cuadrix HQ. Both sides can
-- download the signed PDF, with a signing record (who, when, from which
-- IP and device, and a fingerprint of the exact text signed).
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run (after 0013).
-- Safe to run more than once.

create table if not exists public.cuadrix_agreements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- Which agreement and which wording, like "pilot" + "2026-12-15".
  kind text not null default 'pilot' check (kind in ('pilot')),
  version text not null check (length(version) between 1 and 40),
  language text not null check (language in ('es', 'en')),
  -- The exact words the owner signed (names and dates filled in),
  -- and their SHA-256 fingerprint, so any later change would show.
  body text not null check (length(body) between 1 and 40000),
  body_sha256 text not null check (body_sha256 ~ '^[0-9a-f]{64}$'),
  owner_name text not null check (length(trim(owner_name)) between 1 and 120),
  business_name text not null check (length(trim(business_name)) between 1 and 120),
  start_date date not null,
  -- Privacy note version the owner was shown (its "last updated" date).
  privacy_version text not null default '' check (length(privacy_version) <= 40),
  -- The owner's side.
  owner_consent_at timestamptz not null,
  owner_initials text not null check (length(trim(owner_initials)) between 1 and 6),
  -- [{ "clause": 3, "at": "2026-12-20T..." }, ...]
  owner_initialed jsonb not null default '[]'::jsonb
    check (jsonb_typeof(owner_initialed) = 'array' and pg_column_size(owner_initialed) < 4000),
  owner_sign_name text not null check (length(trim(owner_sign_name)) between 1 and 120),
  -- A drawn signature as a PNG data URL. Empty when they only typed their name.
  owner_signature_png text not null default '' check (length(owner_signature_png) <= 300000),
  owner_signed_at timestamptz not null,
  owner_user_id uuid references auth.users (id) on delete set null,
  owner_email text not null default '' check (length(owner_email) <= 200),
  owner_ip text not null default '' check (length(owner_ip) <= 100),
  owner_user_agent text not null default '' check (length(owner_user_agent) <= 400),
  -- Cuadrix's side (the counter-signature).
  cuadrix_sign_name text not null default '' check (length(cuadrix_sign_name) <= 120),
  cuadrix_title text not null default '' check (length(cuadrix_title) <= 120),
  cuadrix_signature_png text not null default '' check (length(cuadrix_signature_png) <= 300000),
  cuadrix_signed_at timestamptz,
  cuadrix_email text not null default '' check (length(cuadrix_email) <= 200),
  cuadrix_ip text not null default '' check (length(cuadrix_ip) <= 100),
  cuadrix_user_agent text not null default '' check (length(cuadrix_user_agent) <= 400),
  -- owner_signed: waiting for Cuadrix. complete: both signed. void: replaced or cancelled.
  status text not null default 'owner_signed' check (status in ('owner_signed', 'complete', 'void')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One live agreement of each kind per business.
create unique index if not exists cuadrix_agreements_live_idx
  on public.cuadrix_agreements (business_id, kind) where status <> 'void';
create index if not exists cuadrix_agreements_status_idx
  on public.cuadrix_agreements (status, created_at desc);

drop trigger if exists cuadrix_agreements_touch on public.cuadrix_agreements;
create trigger cuadrix_agreements_touch before update on public.cuadrix_agreements
  for each row execute function public.touch_updated_at();

-- Every step of the signing, for the signing record.
create table if not exists public.cuadrix_agreement_events (
  id bigint generated always as identity primary key,
  agreement_id uuid references public.cuadrix_agreements (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- opened: the owner opened the agreement. consented, initialed, signed: the owner's steps.
  -- countersigned: Cuadrix signed. downloaded: someone downloaded the PDF.
  event text not null check (event in ('opened', 'consented', 'initialed', 'signed', 'countersigned', 'downloaded', 'voided')),
  actor text not null check (actor in ('owner', 'cuadrix')),
  detail text not null default '' check (length(detail) <= 300),
  email text not null default '' check (length(email) <= 200),
  ip text not null default '' check (length(ip) <= 100),
  user_agent text not null default '' check (length(user_agent) <= 400),
  created_at timestamptz not null default now()
);

create index if not exists cuadrix_agreement_events_idx
  on public.cuadrix_agreement_events (business_id, created_at);

-- Owners and office staff can read their own agreement and its record.
-- Only the server writes (with the secret key), so the times, IPs and
-- fingerprints come from the server, never from the phone.
alter table public.cuadrix_agreements enable row level security;
alter table public.cuadrix_agreement_events enable row level security;

drop policy if exists "managers read agreements" on public.cuadrix_agreements;
create policy "managers read agreements" on public.cuadrix_agreements
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers read agreement events" on public.cuadrix_agreement_events;
create policy "managers read agreement events" on public.cuadrix_agreement_events
  for select to authenticated using (public.is_manager(business_id));

revoke all on public.cuadrix_agreements, public.cuadrix_agreement_events from anon, authenticated;
grant select on public.cuadrix_agreements, public.cuadrix_agreement_events to authenticated;

grant all on public.cuadrix_agreements, public.cuadrix_agreement_events to service_role;
grant all on all sequences in schema public to service_role;
