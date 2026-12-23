-- ============================================================
-- 0060: owners call the Cuadrix number, leave a message and get an answer.
--
-- A phone message is a help request like any other (problem_reports). New here:
--   * recording_sid  Twilio's id of the recording, so the same message is never saved
--                    twice. The recording itself is deleted once it is written down.
--   * from_phone     the number they called from. Empty for requests from the app.
--   * reply_en       what Michael wrote, when `reply` is its translation.
--   * told_by        how the owner got the last answer ("WhatsApp, email"). Empty: only in Help.
--   * reopened       they read the answer and still need help.
-- Same access as before: members read their own business's rows, only the server writes.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.problem_reports
  add column if not exists recording_sid text not null default '' check (length(recording_sid) <= 64),
  add column if not exists from_phone text not null default '' check (length(from_phone) <= 30),
  add column if not exists reply_en text not null default '' check (length(reply_en) <= 4000),
  add column if not exists told_by text not null default '' check (length(told_by) <= 60),
  add column if not exists reopened boolean not null default false;

create unique index if not exists problem_reports_recording_idx on public.problem_reports (recording_sid) where recording_sid <> '';
create index if not exists problem_reports_from_phone_idx on public.problem_reports (from_phone, created_at desc) where from_phone <> '';
