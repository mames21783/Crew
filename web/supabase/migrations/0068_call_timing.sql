-- ============================================================
-- 0068: how long each step of a translated call took (Jan 1 2027).
--
--   * phone_calls.owner_timing / customer_timing  only milliseconds and counts, never
--     words: {"heard": [n, total, max], "translated": [...], "spoken": [...]}.
--     Each side of a call writes its own, since they can be on different servers.
--     Shown in HQ -> Usage.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.phone_calls add column if not exists owner_timing jsonb not null default '{}'::jsonb;
alter table public.phone_calls add column if not exists customer_timing jsonb not null default '{}'::jsonb;
