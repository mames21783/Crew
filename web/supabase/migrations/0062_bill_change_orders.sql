-- ============================================================
-- 0062: signed change orders go on the invoice.
--
-- The customer signed "price change +$150, new total $1,650", but the invoice still billed
-- the estimate's $1,500. Now the invoice for the whole job, and the one for the rest after a
-- deposit, add a line for each change order the customer signed.
--   * A deposit invoice stays exactly the amount the owner asked for.
--   * Invoices already made don't change.
--   * A change order's price is final: no tax is added to it, as on the paper they signed.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

-- A change order can lower the price, so an invoice line can be negative.
alter table public.invoice_items drop constraint if exists invoice_items_unit_price_cents_check;
alter table public.invoice_items add constraint invoice_items_unit_price_cents_check
  check (unit_price_cents between -100000000 and 1000000000000);

create or replace function public.create_invoice_from_estimate(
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
  -- Signed change orders: what they add to (or take off) the job.
  changes bigint;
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

  select coalesce(sum(d.amount_cents), 0) into changes
  from public.customer_documents d
  where d.estimate_id = est.id and d.kind = 'change_order' and d.status in ('signed', 'complete');

  if dep_count = 0 then
    if p_kind = 'balance' then
      raise exception 'no deposit to bill the rest of' using errcode = '22023';
    end if;
    -- No deposit: one invoice for the whole job.
    insert into public.invoices (business_id, customer_id, estimate_id, kind, title, message,
                                 subtotal_cents, discount_cents, tax_percent, tax_cents, total_cents)
    values (est.business_id, est.customer_id, est.id, 'full', est.title, est.message,
            est.subtotal_cents + changes, est.discount_cents, est.tax_percent, est.tax_cents,
            greatest(est.total_cents + changes, 0))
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
    values (est.business_id, est.customer_id, est.id, 'balance', least(dep_total, greatest(est.total_cents + changes, 0)),
            est.title, est.message, est.subtotal_cents + changes, est.discount_cents, est.tax_percent, est.tax_cents,
            greatest(est.total_cents + changes - dep_total, 0))
    returning id into inv_id;
  end if;

  insert into public.invoice_items
    (invoice_id, business_id, position, kind, description, description_customer, quantity, unit_price_cents)
  select inv_id, est.business_id, i.position, i.kind, i.description, i.description_customer,
         i.quantity, i.unit_price_cents
  from public.estimate_items i where i.estimate_id = est.id;

  -- Then one line per signed change order. Their positions start far past the estimate's own
  -- lines, whose saved translations are matched by position.
  insert into public.invoice_items
    (invoice_id, business_id, position, kind, description, description_customer, quantity, unit_price_cents)
  select inv_id, est.business_id, 1000 + row_number() over (order by d.created_at), 'other', d.title, '', 1, d.amount_cents
  from public.customer_documents d
  where d.estimate_id = est.id and d.kind = 'change_order' and d.status in ('signed', 'complete')
    and coalesce(d.amount_cents, 0) <> 0;

  return inv_id;
end;
$$;
