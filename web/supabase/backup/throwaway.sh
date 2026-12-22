#!/usr/bin/env bash
# Starts a brand-new, empty Supabase in Docker on this machine and writes its address
# and key to /tmp/throwaway.env for restore.mjs. Erases any earlier throwaway.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
DIR=/tmp/cuadrix-throwaway
SKIP=studio,imgproxy,vector,logflare,edge-runtime,realtime,postgres-meta,supavisor,mailpit,postgrest

rm -rf "$DIR"
mkdir -p "$DIR/supabase"
cp "$HERE/../config.jsonc" "$DIR/supabase/"
cp -r "$HERE/../templates" "$DIR/supabase/"
cd "$DIR"
supabase stop --no-backup >/dev/null 2>&1 || true
for try in 1 2 3; do
  supabase start -x "$SKIP" >start.log 2>&1 && break
  [ "$try" = 3 ] && { tail -20 start.log; exit 1; }
  supabase stop --no-backup >/dev/null 2>&1 || true
  sleep 15
done
supabase status -o json 2>/dev/null | node -e '
  const s = JSON.parse(require("fs").readFileSync(0));
  console.log(`export RESTORE_DATABASE_URL="${s.DB_URL}"\nexport RESTORE_SUPABASE_URL="${s.API_URL}"\nexport RESTORE_SUPABASE_KEY="${s.SECRET_KEY}"`);
' > /tmp/throwaway.env
echo "Throwaway database is ready."
