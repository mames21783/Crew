-- ============================================================
-- 0057: the Help button takes any request, not only problems.
--
-- problem_reports keeps every request made with the Help button. New here:
--   * summary  what they need in a sentence or two of plain English, written by
--              the server after the request is saved. `note` keeps their own words.
--   * kind     problem, question or other. Empty on old rows, or if no summary was made.
-- Same access as before: members read their own business's rows, only the server writes.
-- ============================================================

alter table public.problem_reports
  add column if not exists summary text not null default '' check (length(summary) <= 1000),
  add column if not exists kind text not null default '' check (kind in ('', 'problem', 'question', 'other'));
