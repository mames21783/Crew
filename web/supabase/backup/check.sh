#!/usr/bin/env bash
# Proves the backup end to end without touching any real database or the real bucket:
# fill a throwaway database, back it up to a pretend bucket, erase the database, restore, compare.
#
#   bash web/supabase/backup/check.sh     needs Docker, supabase, aws, moto_server, psql and pg_dump 17
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d)
trap 'kill $MOTO 2>/dev/null || true; rm -rf "$T"' EXIT

export BACKUP_BUCKET=cuadrix-backups BACKUP_S3_ENDPOINT=http://127.0.0.1:5055 BACKUP_S3_KEY_ID=test BACKUP_S3_SECRET=test
export BACKUP_PASSPHRASE=only-for-this-pretend-check-123
moto_server -H 127.0.0.1 -p 5055 >"$T/moto.log" 2>&1 & MOTO=$!
s3() { AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_DEFAULT_REGION=us-east-1 aws --endpoint-url "$BACKUP_S3_ENDPOINT" "$@"; }
for _ in $(seq 30); do s3 s3api list-buckets >/dev/null 2>&1 && break; sleep 1; done
s3 s3api create-bucket --bucket "$BACKUP_BUCKET" >/dev/null

# A fingerprint of every row in every table, every sign-in and every stored file.
fingerprint() {
  psql "$RESTORE_DATABASE_URL" -X -q -At -v ON_ERROR_STOP=1 <<'SQL'
select format('select %L, count(*), md5(coalesce(string_agg(t::text, chr(10) order by t::text), %L)) from %I.%I t', schemaname || '.' || tablename, '', schemaname, tablename)
from pg_tables where schemaname in ('public', 'cuadrix_ops') or (schemaname = 'auth' and tablename in ('users', 'identities')) order by 1 \gexec
select bucket_id, name, metadata->>'size', metadata->>'eTag', metadata->>'mimetype' from storage.objects order by 1, 2;
SQL
}
fails() { # fails "words expected in the error" command...
  local words="$1"; shift
  if "$@" >"$T/out" 2>&1; then echo "should have been refused: $*"; exit 1; fi
  grep -q "$words" "$T/out" || { echo "wrong error:"; cat "$T/out"; exit 1; }
}

if [ -z "${KEEP_SOURCE:-}" ]; then
  bash "$HERE/throwaway.sh"
  source /tmp/throwaway.env
  bash "$HERE/../auto/apply.sh" "$RESTORE_DATABASE_URL" >/dev/null
  auth=(-sf -H "apikey: $RESTORE_SUPABASE_KEY" -H "Authorization: Bearer $RESTORE_SUPABASE_KEY")
  curl "${auth[@]}" -o /dev/null -H "content-type: application/json" "$RESTORE_SUPABASE_URL/auth/v1/admin/users" \
    -d '{"email":"owner@backup-check.local","password":"check-password-1","email_confirm":true}'
  psql "$RESTORE_DATABASE_URL" -X -q -v ON_ERROR_STOP=1 <<'SQL'
insert into public.businesses (name, owner_name, phone, trade, owner_language) values ('SECRETNAME Painting', 'José', '9145550100', 'painting', 'es');
insert into public.business_members (business_id, user_id, role) select b.id, u.id, 'owner' from public.businesses b, auth.users u;
insert into public.customers (business_id, name, notes) select id, E'Ana "la jefa" \\ O''Neil', E'tab\there\nnew line \\n not one 🏠 ñ' from public.businesses;
SQL
  printf 'SECRETPHOTO one' > "$T/a"; head -c 300000 /dev/urandom > "$T/b"
  up() { curl "${auth[@]}" -o /dev/null -H "content-type: $2" --data-binary @"$1" "$RESTORE_SUPABASE_URL/storage/v1/object/$3"; }
  up "$T/a" image/jpeg "estimate-photos/11111111-1111-1111-1111-111111111111/photo%20one%20(1).jpg"
  up "$T/b" audio/ogg "chat-media/11111111-1111-1111-1111-111111111111/voice/note"
fi
source /tmp/throwaway.env
export LIVE_DATABASE_URL="$RESTORE_DATABASE_URL" BACKUP_SUPABASE_URL="$RESTORE_SUPABASE_URL" BACKUP_SUPABASE_KEY="$RESTORE_SUPABASE_KEY"
fingerprint > "$T/before"

echo "== back up twice (the second time no photo is copied again)"
node "$HERE/backup.mjs"
s3 s3api list-objects-v2 --bucket "$BACKUP_BUCKET" --prefix files/ --query 'Contents[].[Key,LastModified]' --output text > "$T/files1"
sleep 2
node "$HERE/backup.mjs"
s3 s3api list-objects-v2 --bucket "$BACKUP_BUCKET" --prefix files/ --query 'Contents[].[Key,LastModified]' --output text > "$T/files2"
cmp "$T/files1" "$T/files2"

echo "== nothing readable in the bucket"
s3 s3 cp "s3://$BACKUP_BUCKET" "$T/bucket" --recursive --only-show-errors
if grep -rqa "SECRET" "$T/bucket"; then echo "found readable data in the bucket"; exit 1; fi

echo "== refuses a project with people in it, and a wrong passphrase"
fails "already has people" node "$HERE/restore.mjs" latest
fails "wrong passphrase" env BACKUP_PASSPHRASE=not-the-right-passphrase-456 node "$HERE/restore.mjs" latest
fingerprint | cmp - "$T/before"

echo "== erase the database, restore, compare every row and file"
bash "$HERE/throwaway.sh"
source /tmp/throwaway.env
node "$HERE/restore.mjs" latest
fingerprint > "$T/after"
diff "$T/before" "$T/after"

if [ -z "${KEEP_SOURCE:-}" ]; then
  echo "== the owner can still sign in, and the photo opens"
  curl -sf -o /dev/null -H "apikey: $RESTORE_SUPABASE_KEY" -H "content-type: application/json" "$RESTORE_SUPABASE_URL/auth/v1/token?grant_type=password" \
    -d '{"email":"owner@backup-check.local","password":"check-password-1"}'
  curl "${auth[@]}" "$RESTORE_SUPABASE_URL/storage/v1/object/authenticated/estimate-photos/11111111-1111-1111-1111-111111111111/photo%20one%20(1).jpg" | cmp - "$T/a"
fi
echo "Backup and restore both work."
