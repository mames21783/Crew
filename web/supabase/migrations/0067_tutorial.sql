-- ============================================================
-- 0067: the tutorial covers the whole app (Dec 31 2026).
--
--   * business_prefs.tutorial  what the app can't see from the owner's own data:
--     {"done": ["business"], "skipped": ["crew"], "hidden": true}. The rest of the chapters
--     check themselves off from real customers, estimates, payments, crew and jobs.
--   * Owners who already use the app (two estimates or more) don't get the list back on Home.
--     It stays in Help for them.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.business_prefs add column if not exists tutorial jsonb not null default '{}'::jsonb;

insert into public.business_prefs (business_id, tutorial)
select e.business_id, '{"hidden": true}'::jsonb
from public.estimates e join public.businesses b on b.id = e.business_id
where b.created_at < '2026-12-31'
group by e.business_id having count(*) >= 2
on conflict (business_id) do update set tutorial = excluded.tutorial
  where business_prefs.tutorial = '{}'::jsonb;
