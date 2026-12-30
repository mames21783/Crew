-- ============================================================
-- 0064: the customer gets an email when their job is scheduled (Dec 30 2026).
--
-- Cuadrix emails the customer the day and time when the owner schedules a
-- job, and again if it is moved or canceled.
--   * told_for: who and when the last email was about ("customer|day|time"),
--     so the same news never goes out twice. Empty: nothing sent, or canceled.
--   * told_at: when that email went out.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.jobs add column if not exists told_for text not null default '';
alter table public.jobs add column if not exists told_at timestamptz;
