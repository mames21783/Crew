#!/usr/bin/env bash
# Builds the app against the TEST database, starts it, and clicks through every screen.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${TEST_SUPABASE_URL:?missing}" "${TEST_SUPABASE_PUBLISHABLE_KEY:?missing}" "${TEST_SUPABASE_SECRET_KEY:?missing}"
export NEXT_PUBLIC_SUPABASE_URL="$TEST_SUPABASE_URL"
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$TEST_SUPABASE_PUBLISHABLE_KEY"
export SUPABASE_SECRET_KEY="$TEST_SUPABASE_SECRET_KEY"
export NEXT_PUBLIC_LOGIN_METHODS=email
npx next build >/tmp/smoke-build.log 2>&1 || { tail -30 /tmp/smoke-build.log; exit 1; }
npx next start -p 3100 >/tmp/smoke-server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for i in $(seq 1 30); do curl -s -o /dev/null localhost:3100/login && break; sleep 1; done
node e2e/smoke.mjs
