#!/usr/bin/env bash
# Runs every migration in web/supabase/migrations that this database has not had yet,
# in file-name order, and writes down each one it runs so it never runs twice.
#
#   bash web/supabase/auto/apply.sh "postgresql://..."            run what is new
#   bash web/supabase/auto/apply.sh "postgresql://..." --dry-run  only list what would run
#
# Each migration runs in one transaction together with its "done" note: if any line
# fails, nothing from that file stays, the script stops, and later files wait.
set -euo pipefail

DB_URL="${1:?usage: apply.sh DATABASE_URL [--dry-run]}"
DRY_RUN="${2:-}"
HERE="$(cd "$(dirname "$0")" && pwd)"
MIGRATIONS="$HERE/../migrations"
SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"
LABEL="${DB_LABEL:-database}"

export PGCONNECT_TIMEOUT=20
export PGAPPNAME=cuadrix-auto-migrate
export PGOPTIONS="-c client_min_messages=warning"
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

# Every file needs a unique 4-digit number in front.
dupes=$(ls "$MIGRATIONS" | grep -E '\.sql$' | cut -c1-4 | sort | uniq -d || true)
if [ -n "$dupes" ]; then
  echo "Two migration files share the number(s): $dupes. Rename one before merging." >&2
  exit 1
fi

# Where the robot keeps its notes. Not in "public", so the app's API never shows it.
psql_q <<'SQL'
create schema if not exists cuadrix_ops;
revoke all on schema cuadrix_ops from public;
create table if not exists cuadrix_ops.applied_migrations (
  filename text primary key,
  checksum text not null,
  how text not null,            -- 'auto' (run by the robot) or 'found' (was pasted by hand before)
  applied_at timestamptz not null default now()
);
SQL

found_now=""
# Every run: for each migration not on the list yet, look for what it makes. If it's
# already there (pasted by hand), note it as done instead of running it again.
recorded=$(psql_q -tA -c "select filename from cuadrix_ops.applied_migrations")
{
  echo "Checking $LABEL for migrations that were pasted by hand."
  while IFS='|' read -r file ok; do
    [ -n "$file" ] && [ -f "$MIGRATIONS/$file" ] || continue
    printf '%s\n' "$recorded" | grep -qxF "$file" && continue
    if [ "$ok" = "t" ] && [ -f "$MIGRATIONS/$file" ]; then
      sum=$(sha256sum "$MIGRATIONS/$file" | cut -d' ' -f1)
      if [ "$DRY_RUN" != "--dry-run" ]; then
        psql_q -c "insert into cuadrix_ops.applied_migrations (filename, checksum, how) values ('$file', '$sum', 'found') on conflict do nothing"
      fi
      found_now="$found_now
$file|$sum"
      echo "  already there: $file"
    else
      echo "  missing, will run: $file"
    fi
  done < <(psql_q -tA -f "$HERE/already-run-checks.sql")
  if [ "$DRY_RUN" = "--dry-run" ]; then
    echo "(dry run: notes not saved)"
  fi
}

done_list="$(psql_q -tA -c "select filename || '|' || checksum from cuadrix_ops.applied_migrations")$found_now"
ran=0
{ echo "### $LABEL"; } >> "$SUMMARY"
for path in $(ls "$MIGRATIONS"/*.sql | sort); do
  file=$(basename "$path")
  sum=$(sha256sum "$path" | cut -d' ' -f1)
  prev=$(printf '%s\n' "$done_list" | grep -F "$file|" | head -n1 | cut -d'|' -f2 || true)
  if [ -n "$prev" ]; then
    if [ "$prev" != "$sum" ]; then
      echo "::warning::$file was changed after it already ran on $LABEL. Changes to an old file are NOT run again; put them in a new numbered file."
      echo "- ⚠️ $file changed after it ran (not re-run; use a new file)" >> "$SUMMARY"
    fi
    continue
  fi
  if [ "$DRY_RUN" = "--dry-run" ]; then
    echo "would run: $file"
    echo "- would run: $file" >> "$SUMMARY"
    ran=$((ran + 1))
    continue
  fi
  echo "running: $file"
  if ! psql_q --single-transaction \
      -f "$path" \
      -c "insert into cuadrix_ops.applied_migrations (filename, checksum, how) values ('$file', '$sum', 'auto')"; then
    echo "- ❌ $file FAILED. Nothing from it was kept. Later files did not run." >> "$SUMMARY"
    echo "::error::$file failed on $LABEL. Nothing from it was kept; later migrations were not run."
    exit 1
  fi
  echo "- ✅ ran $file" >> "$SUMMARY"
  ran=$((ran + 1))
done

if [ "$ran" = "0" ]; then
  echo "Nothing new for $LABEL."
  echo "- nothing new" >> "$SUMMARY"
else
  if [ "$DRY_RUN" = "--dry-run" ]; then echo "$LABEL: $ran migration(s) would run."; else echo "$LABEL: $ran migration(s) done."; fi
fi
