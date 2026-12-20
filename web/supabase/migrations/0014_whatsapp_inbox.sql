-- Cuadrix: the translated WhatsApp inbox.
--   * conversations  one per customer: the customer's WhatsApp number, unread count, last message
--   * messages       every message in and out, with what was written and its translation
-- Messages go out from the shared Cuadrix WhatsApp number through Twilio, and
-- customer replies come back through /api/twilio/whatsapp. Only the server
-- (with the secret key) writes these tables; owners and office staff read them.
-- Safe to run more than once.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  -- The customer's number in +15551234567 form: replies from it come here.
  phone text not null default '' check (length(phone) <= 40),
  -- What the list shows: the last message, in the owner's language.
  preview text not null default '' check (length(preview) <= 300),
  unread integer not null default 0 check (unread >= 0),
  last_message_at timestamptz,
  last_inbound_at timestamptz,
  last_outbound_at timestamptz,
  -- When the owner was last told about a new reply on their own WhatsApp.
  last_alert_at timestamptz,
  -- Messages up to here are already summarized in the customer's notes.
  summarized_until timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, customer_id)
);

create index if not exists conversations_phone_idx on public.conversations (phone, last_outbound_at desc);
create index if not exists conversations_business_idx on public.conversations (business_id, last_message_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  -- What was written, in the language it was written in.
  body text not null default '' check (length(body) <= 4000),
  body_lang text not null default '' check (length(body_lang) <= 10),
  -- The same message in the other person's language. Empty when no translation was needed (yet).
  translation text not null default '' check (length(translation) <= 4000),
  translation_lang text not null default '' check (length(translation_lang) <= 10),
  kind text not null default 'text' check (kind in ('text', 'estimate', 'invoice', 'media')),
  status text not null default 'queued'
    check (status in ('queued', 'sent', 'delivered', 'read', 'failed', 'received', 'demo')),
  error text not null default '' check (length(error) <= 300),
  twilio_sid text unique,
  sent_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

drop policy if exists "managers read conversations" on public.conversations;
create policy "managers read conversations" on public.conversations
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers read messages" on public.messages;
create policy "managers read messages" on public.messages
  for select to authenticated using (public.is_manager(business_id));

revoke all on public.conversations, public.messages from anon, authenticated;
grant select on public.conversations, public.messages to authenticated;
-- The server's secret key does every write (sending, replies from Twilio, read marks).
grant all on public.conversations, public.messages to service_role;
-- Chat summaries are saved as customer notes by the server.
grant select, insert on public.customer_notes to service_role;
-- For anyone who ran an earlier copy of this file.
alter table public.conversations add column if not exists summarized_until timestamptz;
