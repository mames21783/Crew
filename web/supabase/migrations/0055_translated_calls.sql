-- ============================================================
-- 0055: translated phone calls on one phone (Dec 22 2026).
--
-- * phone_calls: one row per call through the Cuadrix number: who, when,
--   how long. Never the audio, never what was said.
-- * call_lines: a translated sentence on its way from one side of the call
--   to the other. Deleted the moment it is spoken, and all of a call's
--   lines are deleted when it ends.
-- * usage_events gets the kind 'call' (what a call cost Cuadrix). 'tts' (read-aloud)
--   belongs to 0054; it is listed here too so either file can run last.
-- Server only (the secret key); nobody signed in can read these directly.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

create table if not exists public.phone_calls (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  started_by uuid references auth.users (id) on delete set null,
  -- 'out': the owner called the customer. 'in': the customer called the Cuadrix number.
  direction text not null check (direction in ('out', 'in')),
  -- False when both speak the same language: the call is just connected.
  translated boolean not null default true,
  owner_phone text not null check (length(owner_phone) <= 40),
  customer_phone text not null check (length(customer_phone) <= 40),
  owner_lang text not null check (owner_lang in ('es', 'en')),
  customer_lang text not null check (customer_lang in ('es', 'en')),
  status text not null default 'ringing' check (status in ('ringing', 'active', 'ended')),
  -- Twilio's ids for the two halves of the call.
  owner_sid text not null default '' check (length(owner_sid) <= 64),
  customer_sid text not null default '' check (length(customer_sid) <= 64),
  owner_answered_at timestamptz,
  customer_answered_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists phone_calls_customer_phone_idx on public.phone_calls (customer_phone, created_at desc);
-- One call at a time per business, even if the button is tapped twice.
create unique index if not exists phone_calls_one_live_idx on public.phone_calls (business_id) where status <> 'ended';

create table if not exists public.call_lines (
  id bigint generated always as identity primary key,
  call_id uuid not null references public.phone_calls (id) on delete cascade,
  to_side text not null check (to_side in ('owner', 'customer')),
  body text not null check (length(body) <= 4000),
  created_at timestamptz not null default now()
);
create index if not exists call_lines_to_idx on public.call_lines (call_id, to_side, id);

alter table public.phone_calls enable row level security;
alter table public.call_lines enable row level security;
revoke all on public.phone_calls, public.call_lines from anon, authenticated;
grant all on public.phone_calls, public.call_lines to service_role;

alter table public.usage_events drop constraint if exists usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check
  check (kind in ('ai_draft', 'ai_translate', 'ai_other', 'voice', 'sms', 'whatsapp', 'email', 'call', 'tts'));
