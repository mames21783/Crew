-- Fix: "Listo" and "Escribir" in Para hoy failed on unpaid invoices with
-- "permission denied for table invoices". Owners may change only a few invoice
-- columns (see 0006); this adds the follow-up date to that list and nothing else.
-- The "managers update invoices" rule still limits it to their own business.
-- Safe to run more than once.
grant update (followup_at) on public.invoices to authenticated;
