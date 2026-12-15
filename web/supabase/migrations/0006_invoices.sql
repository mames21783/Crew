-- Cuadrix: invoices and getting paid.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- An accepted estimate becomes an invoice in one tap. The customer opens a
-- private link and pays by card or bank account (Stripe), or the owner marks
-- it paid with cash, check, Zelle or Venmo.

-- ---------------------------------------------------------------
-- Each business's own Stripe account. The money goes straight to the owner.
-- Only the server (with the secret key) writes this table, so an owner can
-- never point their payments at someone else's account.
-- ---------------------------------------------------------------
create table public.business_payments (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  stripe_account_id text not null unique,
  -- Stripe says the account can take card payments.
  charges_enabled boolean not null default false,
  -- Stripe says the account can take bank (ACH) payments.
  bank_enabled boolean not null default false,
  -- The owner finished Stripe's sign-up form.
  details_submitted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger business_payments_touch before update on public.business_payments
  for each row execute function public.touch_updated_at();

alter table public.business_payments enable row level security;
create policy "managers read payment setup" on public.business_payments
  for select to authenticated using (public.is_manager(business_id));
revoke all on public.business_payments from anon, authenticated;
grant select on public.business_payments to authenticated;
-- The server (secret key) records Stripe connections and payments. Newer
-- Supabase projects don't give it table rights automatically.
grant select, insert, update on public.business_payments to service_role;

-- ---------------------------------------------------------------
-- Invoices
-- ---------------------------------------------------------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete restrict,
  -- The estimate it came from. One invoice per estimate.
  estimate_id uuid unique references public.estimates (id) on delete set null,
  -- 1, 2, 3... per business, shown as "Invoice #12".
  number integer not null,
  title text not null default '' check (length(title) <= 160),
  message text not null default '' check (length(message) <= 2000),
  subtotal_cents bigint not null default 0,
  discount_cents bigint not null default 0,
  tax_percent numeric(6, 3) not null default 0,
  tax_cents bigint not null default 0,
  total_cents bigint not null check (total_cents >= 0),
  -- open: waiting for payment. processing: a bank payment is on its way (3-5 days).
  -- paid: done. void: cancelled by the owner.
  status text not null default 'open' check (status in ('open', 'processing', 'paid', 'void')),
  public_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  sent_at timestamptz,
  viewed_at timestamptz,
  paid_at timestamptz,
  paid_method text check (paid_method in ('card', 'bank', 'cash', 'check', 'zelle', 'venmo', 'other')),
  paid_note text not null default '' check (length(paid_note) <= 300),
  -- Filled in by the server when the customer pays online.
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  stripe_fee_cents bigint,
  platform_fee_cents bigint not null default 0,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, number)
);

create index invoices_business_idx on public.invoices (business_id, created_at desc);
create index invoices_customer_idx on public.invoices (customer_id);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  position integer not null default 0,
  kind text not null default 'labor' check (kind in ('labor', 'material', 'other')),
  description text not null check (length(trim(description)) between 1 and 500),
  description_customer text not null default '' check (length(description_customer) <= 500),
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  unit_price_cents bigint not null check (unit_price_cents >= 0)
);

create index invoice_items_invoice_idx on public.invoice_items (invoice_id, position);

create trigger invoices_touch before update on public.invoices
  for each row execute function public.touch_updated_at();

create function public.number_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.businesses where id = new.business_id for update;
  select coalesce(max(i.number), 0) + 1 into new.number
  from public.invoices i where i.business_id = new.business_id;
  return new;
end;
$$;

create trigger invoices_number before insert on public.invoices
  for each row execute function public.number_invoice();

-- ---------------------------------------------------------------
-- Access rules: owners and office staff manage invoices.
-- ---------------------------------------------------------------
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

create policy "managers read invoices" on public.invoices
  for select to authenticated using (public.is_manager(business_id));
create policy "managers add invoices" on public.invoices
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.customers c
                where c.id = customer_id and c.business_id = invoices.business_id)
  );
create policy "managers update invoices" on public.invoices
  for update to authenticated
  using (public.is_manager(business_id))
  with check (
    public.is_manager(business_id)
    and exists (select 1 from public.customers c
                where c.id = customer_id and c.business_id = invoices.business_id)
  );
-- A paid invoice is a record of money received, so it can't be deleted.
create policy "managers delete unpaid invoices" on public.invoices
  for delete to authenticated using (public.is_manager(business_id) and status in ('open', 'void'));

create policy "managers read invoice items" on public.invoice_items
  for select to authenticated using (public.is_manager(business_id));
create policy "managers add invoice items" on public.invoice_items
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.invoices i
                where i.id = invoice_id and i.business_id = invoice_items.business_id)
  );

revoke all on public.invoices, public.invoice_items from anon;
grant select, insert, delete on public.invoices to authenticated;
-- Owners can change only these columns; payment details come from the server.
grant update (status, sent_at, paid_at, paid_method, paid_note) on public.invoices to authenticated;
grant select, insert on public.invoice_items to authenticated;
grant select, update on public.invoices to service_role;
grant select on public.businesses, public.customers to service_role;

-- ---------------------------------------------------------------
-- Turn an accepted estimate into an invoice (or return the one it already has).
-- Runs with the caller's own rights, so the rules above still apply.
-- ---------------------------------------------------------------
create function public.create_invoice_from_estimate(p_estimate_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  est public.estimates;
  inv_id uuid;
begin
  select * into est from public.estimates where id = p_estimate_id;
  if not found then
    raise exception 'estimate not found' using errcode = 'P0002';
  end if;
  if est.status <> 'accepted' then
    raise exception 'estimate not accepted' using errcode = '22023';
  end if;

  select id into inv_id from public.invoices where estimate_id = est.id;
  if inv_id is not null then
    return inv_id;
  end if;

  insert into public.invoices (business_id, customer_id, estimate_id, title, message,
                               subtotal_cents, discount_cents, tax_percent, tax_cents, total_cents)
  values (est.business_id, est.customer_id, est.id, est.title, est.message,
          est.subtotal_cents, est.discount_cents, est.tax_percent, est.tax_cents, est.total_cents)
  returning id into inv_id;

  insert into public.invoice_items
    (invoice_id, business_id, position, kind, description, description_customer, quantity, unit_price_cents)
  select inv_id, est.business_id, i.position, i.kind, i.description, i.description_customer,
         i.quantity, i.unit_price_cents
  from public.estimate_items i where i.estimate_id = est.id;

  return inv_id;
end;
$$;

revoke all on function public.create_invoice_from_estimate(uuid) from public;
grant execute on function public.create_invoice_from_estimate(uuid) to authenticated;

-- ---------------------------------------------------------------
-- The customer's link. Anyone holding the secret link can read that one
-- invoice. Paying goes through the server, never straight to the database.
-- ---------------------------------------------------------------
create function public.get_public_invoice(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invoices;
  is_owner boolean;
  result jsonb;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;

  select * into inv from public.invoices where public_token = p_token;
  if not found then
    return null;
  end if;
  is_owner := public.is_manager(inv.business_id);

  if inv.viewed_at is null and not is_owner then
    update public.invoices set viewed_at = now() where id = inv.id;
  end if;

  select jsonb_build_object(
    'number', inv.number,
    'title', inv.title,
    'message', inv.message,
    'status', inv.status,
    'subtotal_cents', inv.subtotal_cents,
    'discount_cents', inv.discount_cents,
    'tax_percent', inv.tax_percent,
    'tax_cents', inv.tax_cents,
    'total_cents', inv.total_cents,
    'created_at', inv.created_at,
    'paid_at', inv.paid_at,
    'paid_method', inv.paid_method,
    'preview', is_owner,
    'can_pay_card', coalesce(p.charges_enabled, false),
    'can_pay_bank', coalesce(p.charges_enabled and p.bank_enabled, false),
    'business', jsonb_build_object('name', b.name, 'phone', b.phone),
    'customer', jsonb_build_object('name', c.name, 'address', c.address, 'language', c.language),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', i.kind,
        'description', case when i.description_customer <> '' then i.description_customer else i.description end,
        'quantity', i.quantity,
        'unit_price_cents', i.unit_price_cents
      ) order by i.position)
      from public.invoice_items i where i.invoice_id = inv.id
    ), '[]'::jsonb)
  ) into result
  from public.businesses b
  join public.customers c on c.id = inv.customer_id
  left join public.business_payments p on p.business_id = b.id
  where b.id = inv.business_id;

  return result;
end;
$$;

revoke all on function public.get_public_invoice(text) from public;
grant execute on function public.get_public_invoice(text) to anon, authenticated;

-- ---------------------------------------------------------------
-- The estimate link now also shows "Pay now" once there's an invoice.
-- Same as before, plus invoice_token.
-- ---------------------------------------------------------------
create or replace function public.get_public_estimate(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  est public.estimates;
  is_owner boolean;
  result jsonb;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;

  select * into est from public.estimates where public_token = p_token;
  if not found then
    return null;
  end if;
  is_owner := public.is_manager(est.business_id);
  if est.status = 'draft' and not is_owner then
    return null;
  end if;

  if est.viewed_at is null and not is_owner then
    update public.estimates set viewed_at = now() where id = est.id;
  end if;

  select jsonb_build_object(
    'number', est.number,
    'title', est.title,
    'message', est.message,
    'status', est.status,
    'valid_until', est.valid_until,
    'subtotal_cents', est.subtotal_cents,
    'discount_cents', est.discount_cents,
    'tax_percent', est.tax_percent,
    'tax_cents', est.tax_cents,
    'total_cents', est.total_cents,
    'sent_at', est.sent_at,
    'responded_at', est.responded_at,
    'responder_name', est.responder_name,
    'preview', is_owner,
    'invoice_token', (select inv.public_token from public.invoices inv
                      where inv.estimate_id = est.id and inv.status <> 'void'),
    'business', jsonb_build_object('name', b.name, 'phone', b.phone),
    'customer', jsonb_build_object('name', c.name, 'address', c.address, 'language', c.language),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', i.kind,
        'description', case when i.description_customer <> '' then i.description_customer else i.description end,
        'quantity', i.quantity,
        'unit_price_cents', i.unit_price_cents
      ) order by i.position)
      from public.estimate_items i where i.estimate_id = est.id
    ), '[]'::jsonb)
  ) into result
  from public.businesses b, public.customers c
  where b.id = est.business_id and c.id = est.customer_id;

  return result;
end;
$$;

revoke all on function public.get_public_estimate(text) from public;
grant execute on function public.get_public_estimate(text) to anon, authenticated;
