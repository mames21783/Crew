-- Cuadrix milestone 3: estimates.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- The owner builds an estimate in Spanish, the customer opens a private
-- link to read it (in their own language) and accept or decline.
-- Also adds painting, construction and fencing as trades.

-- ---------------------------------------------------------------
-- More trades: painting, construction and fencing. A business can do several.
-- ---------------------------------------------------------------
alter table public.businesses drop constraint if exists businesses_trade_check;
alter table public.businesses add constraint businesses_trade_check
  check (trade in ('landscaping', 'cleaning', 'both', 'painting', 'construction', 'fencing', 'other'));

alter table public.businesses
  add column trades text[] not null default '{}'
  check (
    trades <@ array['landscaping', 'cleaning', 'painting', 'construction', 'fencing', 'other']::text[]
    and cardinality(trades) <= 6
  );

update public.businesses
set trades = case when trade = 'both' then array['landscaping', 'cleaning'] else array[trade] end
where trades = '{}';

-- Same as before, plus the list of trades.
drop function public.create_business(text, text, text, text, text);

create function public.create_business(
  p_name text,
  p_owner_name text default '',
  p_phone text default '',
  p_trade text default 'landscaping',
  p_owner_language text default 'es',
  p_trades text[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
  all_trades text[] := coalesce(p_trades,
    case when p_trade = 'both' then array['landscaping', 'cleaning'] else array[p_trade] end);
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- One business per owner for now.
  if exists (select 1 from public.business_members where user_id = uid) then
    raise exception 'already has a business' using errcode = '23505';
  end if;

  insert into public.businesses (name, owner_name, phone, trade, trades, owner_language)
  values (trim(p_name), trim(coalesce(p_owner_name, '')), trim(coalesce(p_phone, '')),
          coalesce(all_trades[1], p_trade), all_trades, p_owner_language)
  returning id into new_id;

  insert into public.business_members (business_id, user_id, role)
  values (new_id, uid, 'owner');

  return new_id;
end;
$$;

revoke all on function public.create_business(text, text, text, text, text, text[]) from public;
grant execute on function public.create_business(text, text, text, text, text, text[]) to authenticated;

-- ---------------------------------------------------------------
-- Estimates
-- ---------------------------------------------------------------
create table public.estimates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete restrict,
  -- 1, 2, 3... per business, shown as "Estimate #12".
  number integer not null,
  title text not null default '' check (length(title) <= 160),
  -- A short note to the customer, shown above the price list.
  message text not null default '' check (length(message) <= 2000),
  -- Private notes for the owner, never shown to the customer.
  notes text not null default '' check (length(notes) <= 2000),
  tax_percent numeric(6, 3) not null default 0 check (tax_percent between 0 and 30),
  -- Kept up to date by save_estimate(), so lists don't add up items.
  subtotal_cents bigint not null default 0,
  tax_cents bigint not null default 0,
  total_cents bigint not null default 0,
  valid_until date,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'accepted', 'declined')),
  -- Secret part of the customer's link. Long and random, so it can't be guessed.
  public_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  sent_at timestamptz,
  viewed_at timestamptz,
  responded_at timestamptz,
  -- The name the customer typed when accepting or declining.
  responder_name text not null default '' check (length(responder_name) <= 120),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, number)
);

create index estimates_business_idx on public.estimates (business_id, created_at desc);
create index estimates_customer_idx on public.estimates (customer_id);

-- Each line of the price list.
create table public.estimate_items (
  id uuid primary key default gen_random_uuid(),
  estimate_id uuid not null references public.estimates (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  position integer not null default 0,
  kind text not null default 'labor' check (kind in ('labor', 'material', 'other')),
  -- What the owner wrote (usually Spanish) and what the customer reads
  -- (usually English). If the customer text is empty they see the original.
  description text not null check (length(trim(description)) between 1 and 500),
  description_customer text not null default '' check (length(description_customer) <= 500),
  quantity numeric(10, 2) not null default 1 check (quantity > 0 and quantity <= 100000),
  unit_price_cents bigint not null check (unit_price_cents between 0 and 100000000),
  created_at timestamptz not null default now()
);

create index estimate_items_estimate_idx on public.estimate_items (estimate_id, position);

create trigger estimates_touch before update on public.estimates
  for each row execute function public.touch_updated_at();

-- Give each new estimate the next number for its business.
create function public.number_estimate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Lock the business row so two estimates saved at once get different numbers.
  perform 1 from public.businesses where id = new.business_id for update;
  select coalesce(max(e.number), 0) + 1 into new.number
  from public.estimates e where e.business_id = new.business_id;
  return new;
end;
$$;

create trigger estimates_number before insert on public.estimates
  for each row execute function public.number_estimate();

-- ---------------------------------------------------------------
-- Access rules: owners and office staff manage estimates.
-- Crews don't see prices.
-- ---------------------------------------------------------------
alter table public.estimates enable row level security;
alter table public.estimate_items enable row level security;

create policy "managers read estimates" on public.estimates
  for select to authenticated using (public.is_manager(business_id));
create policy "managers add estimates" on public.estimates
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.customers c
                where c.id = customer_id and c.business_id = estimates.business_id)
  );
create policy "managers update estimates" on public.estimates
  for update to authenticated
  using (public.is_manager(business_id))
  with check (
    public.is_manager(business_id)
    and exists (select 1 from public.customers c
                where c.id = customer_id and c.business_id = estimates.business_id)
  );
create policy "managers delete estimates" on public.estimates
  for delete to authenticated using (public.is_manager(business_id));

create policy "managers read estimate items" on public.estimate_items
  for select to authenticated using (public.is_manager(business_id));
create policy "managers add estimate items" on public.estimate_items
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.estimates e
                where e.id = estimate_id and e.business_id = estimate_items.business_id)
  );
create policy "managers update estimate items" on public.estimate_items
  for update to authenticated
  using (public.is_manager(business_id)) with check (public.is_manager(business_id));
create policy "managers delete estimate items" on public.estimate_items
  for delete to authenticated using (public.is_manager(business_id));

revoke all on public.estimates, public.estimate_items from anon;
grant select, insert, update, delete on public.estimates, public.estimate_items to authenticated;

-- ---------------------------------------------------------------
-- Save an estimate and its price list together.
-- Runs with the caller's own rights, so the rules above still apply.
-- p_items: [{"kind","description","description_customer","quantity","unit_price_cents"}]
-- ---------------------------------------------------------------
create function public.save_estimate(
  p_estimate_id uuid,
  p_business_id uuid,
  p_customer_id uuid,
  p_title text,
  p_message text,
  p_notes text,
  p_tax_percent numeric,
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
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'an estimate needs at least one line' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 100 then
    raise exception 'too many lines' using errcode = '22023';
  end if;

  if est_id is null then
    insert into public.estimates (business_id, customer_id, title, message, notes, tax_percent, valid_until)
    values (p_business_id, p_customer_id, trim(p_title), trim(p_message), trim(p_notes),
            coalesce(p_tax_percent, 0), p_valid_until)
    returning id into est_id;
  else
    update public.estimates
    set customer_id = p_customer_id, title = trim(p_title), message = trim(p_message),
        notes = trim(p_notes), tax_percent = coalesce(p_tax_percent, 0), valid_until = p_valid_until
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
  tax := round(sub * coalesce(p_tax_percent, 0) / 100);

  update public.estimates
  set subtotal_cents = sub, tax_cents = tax, total_cents = sub + tax
  where id = est_id;

  return est_id;
end;
$$;

revoke all on function public.save_estimate(uuid, uuid, uuid, text, text, text, numeric, date, jsonb) from public;
grant execute on function public.save_estimate(uuid, uuid, uuid, text, text, text, numeric, date, jsonb) to authenticated;

-- ---------------------------------------------------------------
-- The customer's link. Anyone holding the secret link can read that one
-- estimate (never a draft) and accept or decline it. Nothing else.
-- ---------------------------------------------------------------
create function public.get_public_estimate(p_token text)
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

create function public.respond_to_estimate(p_token text, p_accept boolean, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_status text := case when p_accept then 'accepted' else 'declined' end;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 120 then
    raise exception 'name required' using errcode = '22023';
  end if;

  -- Only an estimate that was sent and not yet answered can be answered.
  update public.estimates
  set status = new_status, responded_at = now(), responder_name = trim(p_name)
  where public_token = p_token and status = 'sent';
  if not found then
    return null;
  end if;
  return new_status;
end;
$$;

revoke all on function public.respond_to_estimate(text, boolean, text) from public;
grant execute on function public.respond_to_estimate(text, boolean, text) to anon, authenticated;
