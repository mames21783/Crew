-- ============================================================
-- 0041: before and after photos on jobs (Michael, Dec 20 2026).
--
-- The owner, office or the crew on the job take "before" photos when they
-- arrive and "after" photos when they finish. The customer sees them on the
-- invoice link for that job (the owner can hide any photo).
-- Files go in the private "estimate-photos" bucket (0027), under the
-- business's folder. Written only by the server, after it checks the person
-- manages the business or is on that job's crew.
-- Runs by itself on merge (supabase/auto). Safe to run twice.
-- ============================================================

create table if not exists public.job_photos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  kind text not null check (kind in ('before', 'after')),
  path text not null unique,
  show_customer boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint job_photos_path_check check (
    path ~ '^[0-9a-f-]{36}/[0-9a-f]{32}\.(jpg|png|webp)$'
    and split_part(path, '/', 1) = business_id::text
  )
);

create index if not exists job_photos_job_idx on public.job_photos (job_id, kind, created_at);

alter table public.job_photos enable row level security;
drop policy if exists "managers and job crew read job photos" on public.job_photos;
create policy "managers and job crew read job photos" on public.job_photos
  for select to authenticated using (public.is_manager(business_id) or public.on_job_crew(job_id));
revoke all on public.job_photos from anon, authenticated;
grant select on public.job_photos to authenticated;
grant all on public.job_photos to service_role;
