-- Optional discount at the bottom of an estimate, at the owner's discretion:
-- a percent or a dollar amount. It comes off before sales tax.

alter table public.estimates
  add column discount_kind text not null default 'percent' check (discount_kind in ('percent', 'amount')),
  add column discount_value numeric(12, 2) not null default 0
    check (discount_value >= 0 and (discount_kind = 'amount' or discount_value <= 100)),
  add column discount_cents bigint not null default 0 check (discount_cents >= 0);

drop function public.save_estimate(uuid, uuid, uuid, text, text, text, numeric, date, jsonb);

create function public.save_estimate(
  p_estimate_id uuid,
  p_business_id uuid,
  p_customer_id uuid,
  p_title text,
  p_message text,
  p_notes text,
  p_tax_percent numeric,
  p_discount_kind text,
  p_discount_value numeric,
  p_valid_until date,
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  est_id uuid := p_estimate_id;
  sub bigint;
  tax bigint;
  disc bigint;
  kind text := case when p_discount_kind = 'amount' then 'amount' else 'percent' end;
  dval numeric := coalesce(p_discount_value, 0);
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'an estimate needs at least one line' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 100 then
    raise exception 'too many lines' using errcode = '22023';
  end if;

  if est_id is null then
    insert into public.estimates (business_id, customer_id, title, message, notes, tax_percent,
                                  discount_kind, discount_value, valid_until)
    values (p_business_id, p_customer_id, trim(p_title), trim(p_message), trim(p_notes),
            coalesce(p_tax_percent, 0), kind, dval, p_valid_until)
    returning id into est_id;
  else
    update public.estimates
    set customer_id = p_customer_id, title = trim(p_title), message = trim(p_message),
        notes = trim(p_notes), tax_percent = coalesce(p_tax_percent, 0),
        discount_kind = kind, discount_value = dval, valid_until = p_valid_until
    -- Once the customer has answered, the estimate is final.
    where id = est_id and business_id = p_business_id and status in ('draft', 'sent');
    if not found then
      raise exception 'estimate not found or already answered' using errcode = 'P0002';
    end if;
    delete from public.estimate_items where estimate_id = est_id;
  end if;

  insert into public.estimate_items
    (estimate_id, business_id, position, kind, description, description_customer, quantity, unit_price_cents)
  select est_id, p_business_id, (i.ord - 1)::int,
         coalesce(i.item ->> 'kind', 'labor'),
         trim(i.item ->> 'description'),
         trim(coalesce(i.item ->> 'description_customer', '')),
         coalesce((i.item ->> 'quantity')::numeric, 1),
         (i.item ->> 'unit_price_cents')::bigint
  from jsonb_array_elements(p_items) with ordinality as i (item, ord);

  select coalesce(sum(round(quantity * unit_price_cents)), 0)::bigint into sub
  from public.estimate_items where estimate_id = est_id;
  -- The discount comes off before tax, and never below zero.
  disc := least(sub, case when kind = 'percent' then round(sub * dval / 100) else round(dval * 100) end)::bigint;
  tax := round((sub - disc) * coalesce(p_tax_percent, 0) / 100);

  update public.estimates
  set subtotal_cents = sub, discount_cents = disc, tax_cents = tax, total_cents = sub - disc + tax
  where id = est_id;

  return est_id;
end;
$$;

revoke all on function public.save_estimate(uuid, uuid, uuid, text, text, text, numeric, text, numeric, date, jsonb) from public;
grant execute on function public.save_estimate(uuid, uuid, uuid, text, text, text, numeric, text, numeric, date, jsonb) to authenticated;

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
  -- The owner can preview a draft; customers only see sent estimates.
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
