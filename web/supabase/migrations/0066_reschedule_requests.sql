-- ============================================================
-- 0066: "Need to Reschedule" (Dec 31 2026).
--
-- The confirmation and the day-before reminder carry a link to the customer's page for
-- that job (cuadrix.app/j/k7mq2xw9tn4hc3pz), where they can ask for another day.
-- It is only a request: nothing moves until the owner picks the new day.
--   * public_token     the secret in that link, like estimates and invoices (0063).
--   * resched_at       when the customer asked. Empty: no request waiting.
--   * resched_day      the day they'd like, if they picked one.
--   * resched_note     their own words, and resched_note_tr / _lang: the same in the
--                      owner's language.
-- The request goes away by itself once the job has a new day, time, customer or status.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.jobs add column if not exists public_token text not null default public.new_link_token();
create unique index if not exists jobs_public_token_idx on public.jobs (public_token);

alter table public.jobs
  add column if not exists resched_at timestamptz,
  add column if not exists resched_day date,
  add column if not exists resched_note text not null default '' check (length(resched_note) <= 500),
  add column if not exists resched_note_tr text not null default '' check (length(resched_note_tr) <= 2000),
  add column if not exists resched_note_lang text not null default '' check (length(resched_note_lang) <= 5);

create or replace function public.clear_reschedule_request()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.resched_at := null;
  new.resched_day := null;
  new.resched_note := '';
  new.resched_note_tr := '';
  new.resched_note_lang := '';
  return new;
end;
$$;

drop trigger if exists jobs_clear_reschedule on public.jobs;
create trigger jobs_clear_reschedule
  before update on public.jobs
  for each row
  when (old.resched_at is not null and (
    new.day is distinct from old.day or new.start_time is distinct from old.start_time
    or new.customer_id is distinct from old.customer_id or new.status is distinct from old.status))
  execute function public.clear_reschedule_request();
