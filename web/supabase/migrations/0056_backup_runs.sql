-- ============================================================
-- 0056: a note each time the nightly backup finishes.
--
--   * backup_runs  one row per nightly copy, and when a test restore of it
--                  passed. The app's morning check reads it and tells Michael
--                  if last night's copy is missing (lib/health-rules.ts).
--
-- Written by the backup job (GitHub Actions "Nightly backup"), read only by the server.
-- ============================================================

create table if not exists public.backup_runs (
  name text primary key check (length(name) between 1 and 80),
  saved_at timestamptz not null default now(),
  restore_tested_at timestamptz,
  warning text not null default '' check (length(warning) <= 500)
);

create index if not exists backup_runs_saved_idx on public.backup_runs (saved_at desc);

alter table public.backup_runs enable row level security;
revoke all on public.backup_runs from anon, authenticated;
grant all on public.backup_runs to service_role;
