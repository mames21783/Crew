# Automatic database updates

When a pull request with a new file in `web/supabase/migrations/` is merged, GitHub runs it for you:
first on **cuadrix-test**, then on the live **cuadrix** database. If the test database fails, the live one is not touched.
No more pasting SQL into Supabase.

See each run in GitHub → **Actions** → **Database updates**. Green = done. Red = it stopped, and nothing from the failed file was kept.

## One-time setup (Michael, on the laptop, about 10 minutes)

Do this twice: once for **cuadrix-test**, once for **cuadrix**.

1. Open supabase.com and the project.
2. **Project Settings → Database → Reset database password → Generate a password.** Copy it and save it in your password manager. (The app doesn't use this password, so nothing breaks.)
3. Click **Connect** at the top of the page. Pick **Session pooler** and copy the address. It starts with `postgresql://postgres.` and ends with `:5432/postgres`.
4. In that address, replace `[YOUR-PASSWORD]` (brackets too) with the password from step 2.
5. Open github.com/mames21783/crew → **Settings → Secrets and variables → Actions → New repository secret**.
   - For cuadrix-test: Name `TEST_DATABASE_URL`, Secret = the address from step 4.
   - For cuadrix: Name `LIVE_DATABASE_URL`, Secret = its address.
6. Click **Add secret**.

Then GitHub → **Actions → Database updates → Run workflow** (leave "Only show what would run" ticked the first time) to check it connects.

## How it knows what already ran

It keeps a list in each database (`cuadrix_ops.applied_migrations`). Before each run, `already-run-checks.sql` looks for what
each old migration made (0001–0022, 0027, 0035, 0036, 0040 were pasted by hand), marks those as done, and runs only what's missing.

## Rules for new migrations (for Claude)

- Next free number, 4 digits, never reuse one. Two files with the same number stop the run.
- Safe to run twice: `create table if not exists`, `add column if not exists`, `create or replace function`,
  `drop policy if exists` before `create policy`, `on conflict do nothing` for inserts.
  The "Database check" on each pull request runs new files twice on a fresh database to prove it.
- Never edit a migration after it merged; it won't run again. Put the change in a new file.
- New tables need `grant ... to service_role` (admin mode).
- No more "run this in SQL Editor" steps for Michael. Also append new migrations to the test-setup SQL as before.
