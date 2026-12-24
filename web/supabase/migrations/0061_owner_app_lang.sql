-- ============================================================
-- 0061: the language the owner last used the app in (the ES/EN switch).
--
-- The switch is only a cookie on each phone, so a phone call to Cuadrix couldn't follow it.
--   * app_lang  '' until known; then calls use owner_language, picked at sign-up.
-- Translations of messages and calls with customers still follow owner_language.
-- Same access as before: owner and office update their own business's row.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

alter table public.businesses
  add column if not exists app_lang text not null default '' check (app_lang in ('', 'es', 'en'));
