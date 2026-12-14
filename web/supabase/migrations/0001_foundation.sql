-- Cuadrix milestone 1: businesses, their owners, and customers.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Every table uses row-level security: an owner can only ever see
-- rows that belong to their own business.

-- ---------------------------------------------------------------
-- Businesses (one per crew company)
-- ---------------------------------------------------------------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  owner_name text not null default '' check (length(owner_name) <= 120),
  phone text not null default '' check (length(phone) <= 40),
  trade text not null default 'landscaping'
    check (trade in ('landscaping', 'cleaning', 'both', 'other')),
  -- Language the owner reads the app in.
  owner_language text not null default 'es' check (owner_language in ('es', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Who can use each business. Starts with the owner; office helpers,
-- crew leaders and workers are invited in milestone 7.
create table public.business_members (
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner'
    check (role in ('owner', 'office', 'crew_lead', 'worker')),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

create index business_members_user_idx on public.business_members (user_id);

-- ---------------------------------------------------------------
-- Customers (the people the crew works for)
-- ---------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  phone text not null default '' check (length(phone) <= 40),
  email text not null default '' check (length(email) <= 200),
  address text not null default '' check (length(address) <= 300),
  -- Language the customer receives texts, estimates and receipts in.
  language text not null default 'en' check (language in ('en', 'es')),
  notes text not null default '' check (length(notes) <= 2000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customers_business_idx on public.customers (business_id, archived, name);

-- ---------------------------------------------------------------
-- Keep updated_at current
-- ---------------------------------------------------------------
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger businesses_touch before update on public.businesses
  for each row execute function public.touch_updated_at();
create trigger customers_touch before update on public.customers
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------
-- Access rules
-- ---------------------------------------------------------------
-- True when the signed-in user belongs to the business.
create function public.is_member(target_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.business_members m
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_member(uuid) from public;
grant execute on function public.is_member(uuid) to authenticated;

-- True when the signed-in user is an owner or office helper of the business.
create function public.is_manager(target_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.business_members m
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'office')
  );
$$;

revoke all on function public.is_manager(uuid) from public;
grant execute on function public.is_manager(uuid) to authenticated;

alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.customers enable row level security;

-- Businesses: members can read; owners and office can edit.
-- Creation goes through create_business() below.
create policy "members read business" on public.businesses
  for select to authenticated using (public.is_member(id));
create policy "managers update business" on public.businesses
  for update to authenticated using (public.is_manager(id)) with check (public.is_manager(id));

-- Memberships: you can see your own rows. No direct inserts or deletes.
create policy "read own memberships" on public.business_members
  for select to authenticated using (user_id = (select auth.uid()));

-- Customers: everyone in the business can read (crews need addresses);
-- only owners and office can add, change or delete.
create policy "members read customers" on public.customers
  for select to authenticated using (public.is_member(business_id));
create policy "managers add customers" on public.customers
  for insert to authenticated with check (public.is_manager(business_id));
create policy "managers update customers" on public.customers
  for update to authenticated
  using (public.is_manager(business_id)) with check (public.is_manager(business_id));
create policy "managers delete customers" on public.customers
  for delete to authenticated using (public.is_manager(business_id));

-- Only the signed-in role gets table access at all.
revoke all on public.businesses, public.business_members, public.customers from anon;
grant select, update on public.businesses to authenticated;
grant select on public.business_members to authenticated;
grant select, insert, update, delete on public.customers to authenticated;

-- ---------------------------------------------------------------
-- Create a business and make the caller its owner, in one step.
-- ---------------------------------------------------------------
create function public.create_business(
  p_name text,
  p_owner_name text default '',
  p_phone text default '',
  p_trade text default 'landscaping',
  p_owner_language text default 'es'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- One business per owner for now.
  if exists (select 1 from public.business_members where user_id = uid) then
    raise exception 'already has a business' using errcode = '23505';
  end if;

  insert into public.businesses (name, owner_name, phone, trade, owner_language)
  values (trim(p_name), trim(coalesce(p_owner_name, '')), trim(coalesce(p_phone, '')),
          p_trade, p_owner_language)
  returning id into new_id;

  insert into public.business_members (business_id, user_id, role)
  values (new_id, uid, 'owner');

  return new_id;
end;
$$;

revoke all on function public.create_business(text, text, text, text, text) from public;
grant execute on function public.create_business(text, text, text, text, text) to authenticated;
