-- Cuadrix: customers sign on the phone.
--   * Estimates: when a customer accepts, they agree to sign electronically and
--     can draw their signature. Kept with the estimate.
--   * customer_documents: change orders (a change of work and price during a job)
--     and the owner's own agreements. The customer initials and signs from a
--     private link (or on the owner's phone, in person), then the owner
--     counter-signs. Both get the signed PDF.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run (after 0014).
-- Safe to run more than once.

-- ---------------------------------------------------------------
-- Estimate signatures
-- ---------------------------------------------------------------
alter table public.estimates
  add column if not exists signer_initials text not null default '' check (length(signer_initials) <= 6),
  add column if not exists signature_png text not null default '' check (length(signature_png) <= 300000),
  add column if not exists signature_consent_at timestamptz,
  add column if not exists signer_ip text not null default '' check (length(signer_ip) <= 100),
  add column if not exists signer_user_agent text not null default '' check (length(signer_user_agent) <= 400);

-- ---------------------------------------------------------------
-- Change orders and agreements
-- ---------------------------------------------------------------
create table if not exists public.customer_documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete restrict,
  -- The job a change order belongs to.
  estimate_id uuid references public.estimates (id) on delete set null,
  kind text not null check (kind in ('change_order', 'agreement')),
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null check (length(trim(body)) between 1 and 30000),
  -- Ask for initials beside every paragraph (agreements) or beside the price change (change orders).
  initial_each boolean not null default true,
  -- Change orders: how much the price goes up (or down, if negative), and the job's new total.
  amount_cents integer check (amount_cents between -100000000 and 100000000),
  new_total_cents integer check (new_total_cents between 0 and 1000000000),
  -- The secret link the customer opens: /s/<token>.
  public_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  -- sent: waiting for the customer. signed: customer signed, waiting for the owner.
  -- complete: both signed. declined: the customer said no. void: cancelled by the owner.
  status text not null default 'sent' check (status in ('sent', 'signed', 'complete', 'declined', 'void')),
  language text not null default 'en' check (language in ('en', 'es')),
  viewed_at timestamptz,
  -- The customer's side.
  body_sha256 text not null default '' check (body_sha256 = '' or body_sha256 ~ '^[0-9a-f]{64}$'),
  signer_name text not null default '' check (length(signer_name) <= 120),
  signer_initials text not null default '' check (length(signer_initials) <= 6),
  initialed jsonb not null default '[]'::jsonb
    check (jsonb_typeof(initialed) = 'array' and pg_column_size(initialed) < 8000),
  signature_png text not null default '' check (length(signature_png) <= 300000),
  consent_at timestamptz,
  signed_at timestamptz,
  signer_ip text not null default '' check (length(signer_ip) <= 100),
  signer_user_agent text not null default '' check (length(signer_user_agent) <= 400),
  -- Signed in person on the owner's phone (true) or from the customer's own link (false).
  in_person boolean not null default false,
  declined_at timestamptz,
  -- The owner's counter-signature.
  owner_sign_name text not null default '' check (length(owner_sign_name) <= 120),
  owner_signature_png text not null default '' check (length(owner_signature_png) <= 300000),
  owner_signed_at timestamptz,
  owner_user_id uuid references auth.users (id) on delete set null,
  owner_email text not null default '' check (length(owner_email) <= 200),
  owner_ip text not null default '' check (length(owner_ip) <= 100),
  owner_user_agent text not null default '' check (length(owner_user_agent) <= 400),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_documents_business_idx on public.customer_documents (business_id, created_at desc);
create index if not exists customer_documents_customer_idx on public.customer_documents (customer_id, created_at desc);
create index if not exists customer_documents_estimate_idx on public.customer_documents (estimate_id);

drop trigger if exists customer_documents_touch on public.customer_documents;
create trigger customer_documents_touch before update on public.customer_documents
  for each row execute function public.touch_updated_at();

create table if not exists public.customer_document_events (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.customer_documents (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  event text not null check (event in ('created', 'opened', 'consented', 'initialed', 'signed', 'declined', 'countersigned', 'downloaded', 'voided')),
  actor text not null check (actor in ('customer', 'owner')),
  detail text not null default '' check (length(detail) <= 300),
  ip text not null default '' check (length(ip) <= 100),
  user_agent text not null default '' check (length(user_agent) <= 400),
  created_at timestamptz not null default now()
);

create index if not exists customer_document_events_idx on public.customer_document_events (document_id, created_at);

-- Owners and office staff read their own. Only the server writes (secret key),
-- so signing times, IPs and fingerprints come from the server.
alter table public.customer_documents enable row level security;
alter table public.customer_document_events enable row level security;

drop policy if exists "managers read documents" on public.customer_documents;
create policy "managers read documents" on public.customer_documents
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers read document events" on public.customer_document_events;
create policy "managers read document events" on public.customer_document_events
  for select to authenticated using (public.is_manager(business_id));

revoke all on public.customer_documents, public.customer_document_events from anon, authenticated;
grant select on public.customer_documents, public.customer_document_events to authenticated;

grant all on public.customer_documents, public.customer_document_events to service_role;
grant all on all sequences in schema public to service_role;
