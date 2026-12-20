-- ============================================================
-- 0019: Referral rewards (approved by Michael, Dec 20 2026).
--
-- Owners refer a friend with a form (or share their link). The friend
-- lands in Cuadrix HQ -> Referrals. When the friend signs up with the
-- same phone or email (or the founder links them), the referral is
-- "joined". After the friend pays 3 months it "counts" and the owner
-- earns credit that matches the plans their referrals pay:
--   1 counted = 3 months, 3 = 6 months, 5 = 12 months (at the average
--   price of the referred plans), each one after 5 = 2 more months of
--   that referral's plan. Credit comes off the bill, never cash.
-- The referred friend gets their first month free.
-- Run once in Supabase -> SQL Editor (production and cuadrix-test).
-- ============================================================

-- Each business's share code, made by the server the first time.
create table public.referral_codes (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6,12}$'),
  created_at timestamptz not null default now()
);

alter table public.referral_codes enable row level security;
create policy "members read own code" on public.referral_codes
  for select to authenticated using (public.is_member(business_id));
revoke all on public.referral_codes from anon, authenticated;
grant select on public.referral_codes to authenticated;

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_business_id uuid not null references public.businesses (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  source text not null default 'form' check (source in ('form', 'link', 'founder')),
  friend_name text not null default '' check (length(friend_name) <= 120),
  friend_business text not null default '' check (length(friend_business) <= 120),
  friend_phone text not null default '' check (length(friend_phone) <= 40),
  friend_email text not null default '' check (length(friend_email) <= 200),
  friend_trade text not null default '' check (length(friend_trade) <= 60),
  note text not null default '' check (length(note) <= 1000),
  -- For matching the friend when they sign up.
  friend_phone_digits text generated always as (right(regexp_replace(friend_phone, '\D', '', 'g'), 10)) stored,
  friend_email_lower text generated always as (lower(trim(friend_email))) stored,
  -- new: waiting for Cuadrix to reach out. contacted: Cuadrix talked to them.
  -- joined: signed up. counted: paid 3 months, credit earned. closed: not joining / void.
  status text not null default 'new' check (status in ('new', 'contacted', 'joined', 'counted', 'closed')),
  referred_business_id uuid unique references public.businesses (id) on delete set null,
  joined_at timestamptz,
  paid_months integer not null default 0 check (paid_months >= 0),
  plan_price_cents integer not null default 0 check (plan_price_cents >= 0),
  counted_at timestamptz,
  founder_note text not null default '' check (length(founder_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (referrer_business_id <> referred_business_id),
  check (source <> 'form' or (length(trim(friend_name)) > 0 and (length(trim(friend_phone)) > 0 or length(trim(friend_email)) > 0)))
);

create index referrals_referrer_idx on public.referrals (referrer_business_id, created_at desc);
create index referrals_status_idx on public.referrals (status, created_at desc);
create index referrals_phone_idx on public.referrals (friend_phone_digits) where referred_business_id is null;
create index referrals_email_idx on public.referrals (friend_email_lower) where referred_business_id is null;

create trigger referrals_touch before update on public.referrals
  for each row execute function public.touch_updated_at();

alter table public.referrals enable row level security;
create policy "members read own referrals" on public.referrals
  for select to authenticated using (public.is_member(referrer_business_id));
create policy "members refer friends" on public.referrals
  for insert to authenticated with check (
    public.is_member(referrer_business_id) and created_by = (select auth.uid()) and source = 'form'
  );
revoke all on public.referrals from anon, authenticated;
-- Owners see their referrals but not Cuadrix's notes or the friend's payments.
grant select (id, referrer_business_id, friend_name, friend_business, friend_phone, friend_email, friend_trade, note, status, created_at, counted_at)
  on public.referrals to authenticated;
grant insert (referrer_business_id, friend_name, friend_business, friend_phone, friend_email, friend_trade, note)
  on public.referrals to authenticated;

-- Credit earned, one row per counted referral (the amount can be 0).
create table public.referral_credits (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  referral_id uuid not null unique references public.referrals (id) on delete cascade,
  amount_cents integer not null check (amount_cents >= 0),
  -- Set once the credit is on the owner's Stripe bill.
  stripe_balance_txn text,
  applied_at timestamptz,
  created_at timestamptz not null default now()
);

create index referral_credits_business_idx on public.referral_credits (business_id, created_at desc);

alter table public.referral_credits enable row level security;
create policy "members read own credits" on public.referral_credits
  for select to authenticated using (public.is_member(business_id));
revoke all on public.referral_credits from anon, authenticated;
grant select on public.referral_credits to authenticated;

-- This Supabase project doesn't grant new tables to the server key on its own.
grant all on public.referral_codes, public.referrals, public.referral_credits to service_role;
