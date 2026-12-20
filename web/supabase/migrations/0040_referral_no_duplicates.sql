-- ============================================================
-- 0040: One referral per friend (Dec 20 2026).
--
-- A double tap on "Send" saved the same friend twice. The app now
-- checks first, and these indexes make a repeat impossible: an owner
-- can have only one open referral per friend's phone, and one per
-- friend's email. Repeats already saved are removed first (the oldest
-- is kept; only ones still waiting, never a joined or counted one).
-- Safe to run more than once. Run in production and cuadrix-test.
-- ============================================================

delete from public.referrals r
using public.referrals keep
where r.referrer_business_id = keep.referrer_business_id
  and r.id <> keep.id
  and r.status in ('new', 'contacted')
  and r.referred_business_id is null
  and (keep.created_at, keep.id) < (r.created_at, r.id)
  and keep.status <> 'closed'
  and (
    (r.friend_phone_digits <> '' and r.friend_phone_digits = keep.friend_phone_digits)
    or (r.friend_email_lower <> '' and r.friend_email_lower = keep.friend_email_lower)
  );

create unique index if not exists referrals_one_per_phone
  on public.referrals (referrer_business_id, friend_phone_digits)
  where friend_phone_digits <> '' and status <> 'closed';

create unique index if not exists referrals_one_per_email
  on public.referrals (referrer_business_id, friend_email_lower)
  where friend_email_lower <> '' and status <> 'closed';
