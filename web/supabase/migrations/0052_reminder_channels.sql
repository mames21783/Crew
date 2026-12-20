-- ============================================================
-- 0052: automatic reminders by text message and email too (Dec 20 2026).
--
-- Until now reminders went by WhatsApp only. The owner now chooses in
-- Ajustes -> Recordatorios automáticos:
--   * by_whatsapp: WhatsApp first,
--   * by_sms: a text message when the customer isn't on WhatsApp (or when
--     WhatsApp is off); needs the 10DLC approval, see TWILIO_SMS_READY,
--   * by_email: an email too, when the customer has an email address.
-- All three start on. reminder_log.channels keeps how each one went out.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.reminder_settings add column if not exists by_whatsapp boolean not null default true;
alter table public.reminder_settings add column if not exists by_sms boolean not null default true;
alter table public.reminder_settings add column if not exists by_email boolean not null default true;

alter table public.reminder_log add column if not exists channels text not null default '';

grant all on public.reminder_settings, public.reminder_log to service_role;
