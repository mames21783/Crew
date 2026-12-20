-- Used once per database, the first time the automatic updates run.
-- Before this robot existed, migrations were pasted into the Supabase SQL
-- Editor by hand. Each line below checks for something that migration made,
-- so the robot knows which ones are already in this database and never runs
-- them a second time. Migrations not listed here (and any that a check says
-- are missing) are run normally.
-- Output: one "filename|t" or "filename|f" row per migration.
select file || '|' || (case when ok then 't' else 'f' end)
from (values
  ('0001_foundation.sql',          to_regclass('public.customers') is not null),
  ('0002_estimates.sql',           to_regclass('public.estimate_items') is not null),
  ('0003_price_book.sql',          exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'businesses' and column_name = 'calc_settings')),
  ('0004_all_trades.sql',          exists (select 1 from pg_constraint where conname = 'businesses_trades_check')),
  ('0005_discount.sql',            exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'estimates' and column_name = 'discount_cents')),
  ('0006_invoices.sql',            to_regclass('public.invoice_items') is not null),
  ('0007_founder.sql',             to_regclass('public.platform_expenses') is not null),
  ('0008_deposits.sql',            exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'invoices' and column_name = 'deposit_cents')),
  ('0009_support_access.sql',      to_regclass('public.support_access_log') is not null),
  ('0010_followups.sql',           exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'invoices' and column_name = 'followup_at')),
  ('0011_customer_history.sql',    to_regclass('public.customer_notes') is not null),
  ('0012_invoice_followup_grant.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'invoices' and column_name = 'followup_at')
                                   and has_column_privilege('authenticated', 'public.invoices', 'followup_at', 'UPDATE')),
  ('0013_custom_items.sql',        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'businesses' and column_name = 'custom_items')),
  ('0014_agreements.sql',          to_regclass('public.cuadrix_agreement_events') is not null),
  ('0015_business_logo.sql',       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'businesses' and column_name = 'logo_path')),
  ('0016_whatsapp_inbox.sql',      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'conversations' and column_name = 'summarized_until')),
  ('0017_estimate_texts.sql',      to_regclass('public.estimate_texts') is not null),
  ('0018_customer_signatures.sql', to_regclass('public.customer_documents') is not null),
  ('0019_referrals.sql',           to_regclass('public.referral_credits') is not null),
  ('0020_switch_offer.sql',        to_regclass('public.switch_offers') is not null),
  ('0021_jobs_crew.sql',           to_regclass('public.job_crew') is not null),
  ('0022_time_clock.sql',          to_regclass('public.time_entries_one_open_idx') is not null),
  ('0027_estimate_photos.sql',     to_regclass('public.estimate_photos') is not null),
  ('0035_problem_reports.sql',     to_regclass('public.problem_reports') is not null),
  ('0036_app_health.sql',          to_regclass('public.weekly_summaries') is not null),
  ('0040_referral_no_duplicates.sql', to_regclass('public.referrals_one_per_email') is not null)
) as checks(file, ok)
order by file;
