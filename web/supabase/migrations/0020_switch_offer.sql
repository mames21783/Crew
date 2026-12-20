-- ============================================================
-- 0020: "2 months free when you switch" (Michael, Dec 20 2026).
--
-- An owner who brings their customers over from another app with the
-- importer (Clientes -> Importar) gets their first 2 paid months free:
-- a 60-day trial on their first Stripe checkout. One row per business.
-- Written only by the server (service role); owners can read their own.
-- Run once in Supabase -> SQL Editor (production and cuadrix-test).
-- ============================================================

create table if not exists public.switch_offers (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  from_app text not null check (length(from_app) between 1 and 40),
  customers_imported integer not null default 0 check (customers_imported >= 0),
  created_at timestamptz not null default now()
);

alter table public.switch_offers enable row level security;
drop policy if exists "members read own switch offer" on public.switch_offers;
create policy "members read own switch offer" on public.switch_offers
  for select to authenticated using (public.is_member(business_id));
revoke all on public.switch_offers from anon, authenticated;
grant select on public.switch_offers to authenticated;
grant all on public.switch_offers to service_role;
