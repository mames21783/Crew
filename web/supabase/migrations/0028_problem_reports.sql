-- ============================================================
-- 0028: "Report a problem" (Michael, Dec 20 2026).
--
-- From any screen, an owner or anyone on their team taps ❓ ->
-- "Report a problem". The app sends a screenshot of the screen, the page,
-- the phone or computer, the time and a note (typed or spoken). It lands in
-- Cuadrix HQ -> Problems as a list Michael works through.
--
-- Written only by the server (service role), after it checks who is
-- signed in. Owners can read their own business's reports, so Help can
-- show "Working on it" / "Fixed" and Cuadrix's answer.
-- Screenshots live in a PRIVATE bucket: only the server (and HQ, through
-- short-lived signed links) can open them.
-- Run once in Supabase -> SQL Editor (production and cuadrix-test).
-- ============================================================

create table if not exists public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  -- Kept when a business (or a demo login) is deleted, so HQ keeps the report.
  business_id uuid references public.businesses (id) on delete set null,
  business_name text not null default '' check (length(business_name) <= 200),
  reported_by uuid references auth.users (id) on delete set null,
  reporter text not null default '' check (length(reporter) <= 200),
  role text not null default '' check (length(role) <= 20),
  is_demo boolean not null default false,
  note text not null default '' check (length(note) <= 4000),
  -- Where and on what: the page, the device, the time on their phone.
  page_path text not null default '' check (length(page_path) <= 500),
  page_title text not null default '' check (length(page_title) <= 200),
  user_agent text not null default '' check (length(user_agent) <= 500),
  device text not null default '' check (length(device) <= 200),
  app_lang text not null default '' check (length(app_lang) <= 5),
  local_time text not null default '' check (length(local_time) <= 80),
  -- Recent error messages the browser saw on that screen (helps find the bug).
  errors text not null default '' check (length(errors) <= 4000),
  -- Files in the "problem-reports" bucket. Empty when none.
  screenshot_path text not null default '' check (length(screenshot_path) <= 300),
  photo_path text not null default '' check (length(photo_path) <= 300),
  -- new: not looked at yet. fixing: Michael is on it. fixed. wont_fix: not a bug / can't fix.
  status text not null default 'new' check (status in ('new', 'fixing', 'fixed', 'wont_fix')),
  -- Cuadrix's answer, shown to the person in Help.
  reply text not null default '' check (length(reply) <= 4000),
  whatsapp_sent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists problem_reports_status_idx on public.problem_reports (status, created_at desc);
create index if not exists problem_reports_business_idx on public.problem_reports (business_id, created_at desc);
create index if not exists problem_reports_reporter_idx on public.problem_reports (reported_by, created_at desc);

drop trigger if exists problem_reports_touch on public.problem_reports;
create trigger problem_reports_touch before update on public.problem_reports
  for each row execute function public.touch_updated_at();

alter table public.problem_reports enable row level security;
drop policy if exists "members read own problem reports" on public.problem_reports;
create policy "members read own problem reports" on public.problem_reports
  for select to authenticated using (business_id is not null and public.is_member(business_id));
revoke all on public.problem_reports from anon, authenticated;
grant select on public.problem_reports to authenticated;
grant all on public.problem_reports to service_role;

-- The bucket. Private: no policies for signed-in people, only the server reads and writes.
-- 3 MB a file (the phone sends a JPEG of the screen, usually 100-600 KB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('problem-reports', 'problem-reports', false, 3145728, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
