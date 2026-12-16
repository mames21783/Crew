-- Cuadrix: deposits.
-- Some jobs need money up front. An accepted estimate can now be billed as:
--   full     one invoice for the whole job (as before)
--   deposit  an invoice for part of the job, to start
--   balance  the rest, after the deposit (job total minus the deposit)
-- Safe to run before the app update: the old app keeps working.

alter table public.invoices
  add column kind text not null default 'full' check (kind in ('full', 'deposit', 'balance')),
  -- On a balance invoice: the deposit taken off the job total.
  add column deposit_cents bigint not null default 0 check (deposit_cents >= 0);

-- An estimate can now have a deposit invoice and a balance invoice.
-- Still at most one live invoice of each kind per estimate.
alter table public.invoices drop constraint if exists invoices_estimate_id_key;
create unique index invoices_estimate_kind_idx on public.invoices (estimate_id, kind)
  where estimate_id is not null and status <> 'void';
create index if not exists invoices_estimate_idx on public.invoices (estimate_id);

-- ---------------------------------------------------------------
-- Turn an accepted estimate into an invoice. Returns the invoice that
-- already exists when there is one, so tapping twice is harmless.
-- Runs with the caller's own rights, so the access rules still apply.
-- ---------------------------------------------------------------
drop function if exists public.create_invoice_from_estimate(uuid);

create function public.create_invoice_from_estimate(
  p_estimate_id uuid,
  p_kind text default 'full',
  p_deposit_cents bigint default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  est public.estimates;
  lang text;
  inv_id uuid;
  dep_count integer;
  dep_total bigint;
begin
  if p_kind is null or p_kind not in ('full', 'deposit', 'balance') then
    raise exception 'unknown invoice kind' using errcode = '22023';
  end if;

  -- Lock the estimate so two taps can't make two invoices.
  select * into est from public.estimates where id = p_estimate_id for update;
  if not found then
    raise exception 'estimate not found' using errcode = 'P0002';
  end if;
  if est.status <> 'accepted' then
    raise exception 'estimate not accepted' using errcode = '22023';
  end if;

  -- Already billed in full: that's the only invoice it needs.
  select id into inv_id from public.invoices
  where estimate_id = est.id and kind = 'full' and status <> 'void';
  if inv_id is not null then
    return inv_id;
  end if;

  select count(*), coalesce(sum(total_cents), 0) into dep_count, dep_total
  from public.invoices
  where estimate_id = est.id and kind = 'deposit' and status <> 'void';

  if p_kind = 'deposit' then
    if dep_count > 0 then
      return (select id from public.invoices
              where estimate_id = est.id and kind = 'deposit' and status <> 'void'
              order by created_at limit 1);
    end if;
    if p_deposit_cents is null or p_deposit_cents < 1 or p_deposit_cents >= est.total_cents then
      raise exception 'deposit must be more than 0 and less than the total' using errcode = '22023';
    end if;

    select c.language into lang from public.customers c where c.id = est.customer_id;

    insert into public.invoices (business_id, customer_id, estimate_id, kind, title, message,
                                 subtotal_cents, discount_cents, tax_percent, tax_cents, total_cents)
    values (est.business_id, est.customer_id, est.id, 'deposit', est.title, est.message,
            p_deposit_cents, 0, 0, 0, p_deposit_cents)
    returning id into inv_id;

    insert into public.invoice_items
      (invoice_id, business_id, position, kind, description, description_customer, quantity, unit_price_cents)
    values (inv_id, est.business_id, 0, 'other',
            case when lang = 'es'
              then 'Depósito para empezar el trabajo (total del trabajo: '
                   || to_char(est.total_cents / 100.0, 'FM$999,999,990.00') || ')'
              else 'Deposit to start the job (job total: '
                   || to_char(est.total_cents / 100.0, 'FM$999,999,990.00') || ')'
            end,
            '', 1, p_deposit_cents);
    return inv_id;
  end if;

  if dep_count = 0 then
    if p_kind = 'balance' then
      raise exception 'no deposit to bill the rest of' using errcode = '22023';
    end if;
    -- No deposit: one invoice for the whole job.
    insert into public.invoices (business_id, customer_id, estimate_id, kind, title, message,
                                 subtotal_cents, discount_cents, tax_percent, tax_cents, total_cents)
    values (est.business_id, est.customer_id, est.id, 'full', est.title, est.message,
            est.subtotal_cents, est.discount_cents, est.tax_percent, est.tax_cents, est.total_cents)
    returning id into inv_id;
  else
    -- There's a deposit: bill the rest (or open the bill already made).
    select id into inv_id from public.invoices
    where estimate_id = est.id and kind = 'balance' and status <> 'void';
    if inv_id is not null then
      return inv_id;
    end if;
    insert into public.invoices (business_id, customer_id, estimate_id, kind, deposit_cents, title, message,
                                 subtotal_cents, discount_cents, tax_percent, tax_cents, total_cents)
    values (est.business_id, est.customer_id, est.id, 'balance', least(dep_total, est.total_cents),
            est.title, est.message, est.subtotal_cents, est.discount_cents, est.tax_percent, est.tax_cents,
            greatest(est.total_cents - dep_total, 0))
    returning id into inv_id;
  end if;

  insert into public.invoice_items
    (invoice_id, business_id, position, kind, description, description_customer, quantity, unit_price_cents)
  select inv_id, est.business_id, i.position, i.kind, i.description, i.description_customer,
         i.quantity, i.unit_price_cents
  from public.estimate_items i where i.estimate_id = est.id;

  return inv_id;
end;
$$;

revoke all on function public.create_invoice_from_estimate(uuid, text, bigint) from public;
grant execute on function public.create_invoice_from_estimate(uuid, text, bigint) to authenticated;

-- ---------------------------------------------------------------
-- The customer's invoice link also says whether it's a deposit or the rest.
-- ---------------------------------------------------------------
create or replace function public.get_public_invoice(p_token text)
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
    'kind', inv.kind,
    'deposit_cents', inv.deposit_cents,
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

-- ---------------------------------------------------------------
-- The estimate link's "pay" button opens the bill that's due now.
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
    -- The bill to pay now: an open one first (the deposit, then the rest).
    'invoice_token', (select inv.public_token from public.invoices inv
                      where inv.estimate_id = est.id and inv.status <> 'void'
                      order by (inv.status = 'open') desc, inv.created_at desc
                      limit 1),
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

