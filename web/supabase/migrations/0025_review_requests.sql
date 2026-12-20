-- ============================================================
-- 0025: Google review requests by WhatsApp (Dec 20 2026).
--
-- The owner pastes their Google review link in Ajustes -> Recordatorios
-- automáticos and turns on "Pedir reseña". The morning after a job is
-- finished or an invoice is paid, Cuadrix asks that customer for a review,
-- once per customer (reminder_log kind 'review', ref_id = customer id).
-- The owner can also tap "Pedir reseña" on a finished job.
-- Needs 0024. Run once in Supabase -> SQL Editor (production and
-- cuadrix-test). Safe to run more than once.
-- ============================================================

alter table public.reminder_settings add column if not exists reviews boolean not null default false;
alter table public.reminder_settings add column if not exists review_link text not null default '';

alter table public.reminder_settings drop constraint if exists reminder_settings_review_link_check;
alter table public.reminder_settings add constraint reminder_settings_review_link_check
  check (review_link = '' or (review_link ~ '^https://[^\s]+$' and length(review_link) <= 300));
