-- ============================================================
-- 0053: two-way texting (SMS) with customers (Dec 21 2026).
--
-- * sms_consents: a customer said yes to texts about their job, on
--   their estimate or invoice page ("Text me about this job"), or by
--   texting the Cuadrix number first. Kept as proof for the carriers'
--   A2P 10DLC rules. STOP sets opted_out_at on every row for that number
--   (one shared Cuadrix number); START clears it.
-- * conversations.channel: how the customer last wrote (WhatsApp or text),
--   so the owner's answer goes back the same way.
-- * messages.channel: which way each message went.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

create table if not exists public.sms_consents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  -- The number that agreed, in +15551234567 form.
  phone text not null check (length(phone) <= 40),
  source text not null check (source in ('estimate', 'invoice', 'inbound')),
  -- The page where they checked the box (no secret token), their IP and browser.
  page text not null default '' check (length(page) <= 200),
  ip text not null default '' check (length(ip) <= 100),
  user_agent text not null default '' check (length(user_agent) <= 300),
  opted_in_at timestamptz not null default now(),
  opted_out_at timestamptz,
  unique (business_id, customer_id)
);

create index if not exists sms_consents_phone_idx on public.sms_consents (phone);

alter table public.sms_consents enable row level security;
drop policy if exists "managers read sms consents" on public.sms_consents;
create policy "managers read sms consents" on public.sms_consents
  for select to authenticated using (public.is_manager(business_id));
revoke all on public.sms_consents from anon, authenticated;
grant select on public.sms_consents to authenticated;
-- The server's secret key does every write (the customer's page, Twilio's webhook).
grant all on public.sms_consents to service_role;

alter table public.conversations add column if not exists channel text not null default 'whatsapp';
alter table public.messages add column if not exists channel text not null default 'whatsapp';
do $$ begin
  alter table public.conversations add constraint conversations_channel_check check (channel in ('whatsapp', 'sms'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.messages add constraint messages_channel_check check (channel in ('whatsapp', 'sms'));
exception when duplicate_object then null; end $$;
