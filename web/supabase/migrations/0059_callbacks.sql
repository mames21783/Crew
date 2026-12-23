-- ============================================================
-- 0059: "Call me back" in Help, instead of an open phone line.
--
--   * problem_reports.callback_phone  the number they want to be called at. Empty: no call asked for.
--   * problem_reports.callback_time   when it suits them: any, morning, afternoon or evening.
--   * help_answers.status "asked"     Lupe asked something back about a problem.
-- ============================================================

alter table public.problem_reports
  add column if not exists callback_phone text not null default '' check (length(callback_phone) <= 30),
  add column if not exists callback_time text not null default '' check (callback_time in ('', 'any', 'morning', 'afternoon', 'evening'));

alter table public.help_answers drop constraint if exists help_answers_status_check;
alter table public.help_answers add constraint help_answers_status_check check (status in ('answered', 'solved', 'person', 'asked'));
