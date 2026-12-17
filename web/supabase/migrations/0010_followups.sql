-- Cuadrix: "Para hoy" follow-ups.
-- Remembers when the owner last nudged a customer about an estimate or an
-- unpaid invoice, so it drops off today's list for a few days.
-- Safe to run more than once.

alter table public.estimates add column if not exists followup_at timestamptz;
alter table public.invoices add column if not exists followup_at timestamptz;
