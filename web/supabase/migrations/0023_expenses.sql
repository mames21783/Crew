-- ============================================================
-- 0023: expenses and receipts, for profit per job (Dec 20 2026).
--
-- The owner (or a crew member on a job) snaps a supply receipt; Cuadrix
-- reads the store, total and date, and files it on the job. A job's
-- profit = its price - expenses on it - crew hours x pay (0022).
-- Receipt photos live in the private "receipts" bucket. Only the server
-- touches them (uploads and short-lived links), so no storage policies.
-- Needs 0021. Run once in Supabase -> SQL Editor (production and cuadrix-test).
-- Safe to run more than once.
-- ============================================================

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  vendor text not null default '' check (length(vendor) <= 120),
  category text not null default 'materials'
    check (category in ('materials', 'gas', 'tools', 'equipment', 'dump', 'subcontractor', 'permits', 'other')),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000),
  spent_on date not null default current_date,
  note text not null default '' check (length(note) <= 300),
  receipt_path text check (receipt_path is null or receipt_path ~ '^[0-9a-f-]{36}/[0-9a-f]{32}\.jpg$'),
  -- Who added it: the crew member's roster row when it came from Mi día.
  crew_member_id uuid references public.crew_members (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists expenses_business_idx on public.expenses (business_id, spent_on desc);
create index if not exists expenses_job_idx on public.expenses (job_id);

alter table public.expenses enable row level security;
drop policy if exists "managers read expenses" on public.expenses;
create policy "managers read expenses" on public.expenses
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers add expenses" on public.expenses;
create policy "managers add expenses" on public.expenses
  for insert to authenticated with check (
    public.is_manager(business_id)
    and (job_id is null or exists (select 1 from public.jobs j where j.id = job_id and j.business_id = expenses.business_id))
  );
drop policy if exists "managers update expenses" on public.expenses;
create policy "managers update expenses" on public.expenses
  for update to authenticated using (public.is_manager(business_id)) with check (public.is_manager(business_id));
drop policy if exists "managers delete expenses" on public.expenses;
create policy "managers delete expenses" on public.expenses
  for delete to authenticated using (public.is_manager(business_id));

revoke all on public.expenses from anon;
grant select, insert, update, delete on public.expenses to authenticated;
grant all on public.expenses to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 2097152, array['image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
