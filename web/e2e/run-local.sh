#!/usr/bin/env bash
# Click through every main screen of Cuadrix at phone size, before a merge.
#
#   bash e2e/run-local.sh          # private local database (needs Docker)
#   bash e2e/run-local.sh test     # the cuadrix-test Supabase project
#
# Never the real database: "test" mode reads TEST_SUPABASE_* only.
set -euo pipefail
cd "$(dirname "$0")/.."
MODE="${1:-local}"

if [ "$MODE" = "test" ]; then
  : "${TEST_SUPABASE_URL:?set TEST_SUPABASE_URL}" "${TEST_SUPABASE_PUBLISHABLE_KEY:?}" "${TEST_SUPABASE_SECRET_KEY:?}"
  SB_URL="$TEST_SUPABASE_URL"; SB_PUB="$TEST_SUPABASE_PUBLISHABLE_KEY"; SB_SECRET="$TEST_SUPABASE_SECRET_KEY"
  LOGIN_METHODS=email; PHONE_LOGIN=0
else
  docker info >/dev/null 2>&1 || (dockerd >/tmp/dockerd.log 2>&1 &) ; sleep 3
  # Local Supabase: applies supabase/migrations. Only the services the app uses.
  # Retried: right after a previous run the database can still be starting.
  SKIP=studio,imgproxy,vector,logflare,edge-runtime,realtime,postgres-meta,supavisor
  # "supabase start" keeps an already-running stack as it is: a change to config.jsonc
  # (text sign-in, test numbers) or to the services list would be silently ignored and
  # those steps fail. So restart the stack whenever either changed since it started.
  STAMP=/tmp/cuadrix-supabase-stamp
  WANT=$( { cat supabase/config.jsonc; echo "$SKIP"; } | sha256sum | cut -d' ' -f1)
  if [ "$(cat "$STAMP" 2>/dev/null)" != "$WANT" ]; then
    npx -y supabase@latest stop >/tmp/supabase-stop.log 2>&1 || true
  fi
  started=""
  for _ in 1 2 3; do
    npx -y supabase@latest start -x "$SKIP" >/tmp/supabase-start.log 2>&1 && { started=1; echo "$WANT" > "$STAMP"; break; }
    sleep 10
  done
  [ -n "$started" ] || { tail -20 /tmp/supabase-start.log; exit 1; }
  npx -y supabase@latest db reset >/tmp/supabase-reset.log 2>&1 || { tail -20 /tmp/supabase-reset.log; exit 1; }
  # The database restarts after a reset; wait until it answers.
  for _ in $(seq 30); do STATUS=$(npx -y supabase@latest status -o json 2>/dev/null) && break; sleep 2; done
  SB_URL=$(echo "$STATUS" | node -pe 'JSON.parse(require("fs").readFileSync(0)).API_URL')
  SB_PUB=$(echo "$STATUS" | node -pe 'JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY')
  SB_SECRET=$(echo "$STATUS" | node -pe 'JSON.parse(require("fs").readFileSync(0)).SECRET_KEY')
  # Codes by text/WhatsApp: local Supabase answers fixed test numbers (config.jsonc), nothing is sent.
  LOGIN_METHODS=email,phone,whatsapp; PHONE_LOGIN=1
fi

# A server left over from an earlier run would be tested instead of this code, with its old
# settings (for example no Twilio stand-in). Stop instead of silently reusing it.
for port in 3000 4010 4020 4030; do
  if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$port/"; then
    echo "Port $port is already in use, probably by an earlier run. Stop it first:"
    echo "  pkill -f 'next dev'; pkill -f e2e/mock-ai.mjs; pkill -f e2e/mock-google.mjs"
    exit 1
  fi
done

# Stand-in for the Claude API (and Twilio, port 4020), so voice estimates and WhatsApp can be tested for free.
node e2e/mock-ai.mjs >/tmp/mock-ai.log 2>&1 & MOCK=$!
# Stand-in for Google sign-in and Business Profile reviews (port 4030).
node e2e/mock-google.mjs >/tmp/mock-google.log 2>&1 & MOCK_G=$!
# Explicit env wins over .env.local and over any ANTHROPIC_BASE_URL already set.
NEXT_PUBLIC_SUPABASE_URL="$SB_URL" NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$SB_PUB" SUPABASE_SECRET_KEY="$SB_SECRET" \
NEXT_PUBLIC_LOGIN_METHODS="$LOGIN_METHODS" ANTHROPIC_API_KEY=mock-key ANTHROPIC_BASE_URL=http://127.0.0.1:4010 \
GEOAPIFY_API_KEY=mock-key GEOAPIFY_BASE_URL=http://127.0.0.1:4010/v1/geocode/autocomplete \
DEEPGRAM_API_KEY=mock-key DEEPGRAM_BASE_URL=http://127.0.0.1:4010/v1/listen \
STRIPE_SECRET_KEY= FOUNDER_EMAILS=founder@cuadrix-test.local CRON_SECRET=e2e-cron-secret \
TWILIO_ACCOUNT_SID=ACtest TWILIO_AUTH_TOKEN=test-token TWILIO_API_BASE=http://127.0.0.1:4020 TWILIO_CONTENT_BASE=http://127.0.0.1:4020 \
GOOGLE_CLIENT_ID=mock-client GOOGLE_CLIENT_SECRET=mock-secret GOOGLE_AUTH_URL=http://127.0.0.1:4030/auth GOOGLE_TOKEN_URL=http://127.0.0.1:4030/token \
GOOGLE_REVOKE_URL=http://127.0.0.1:4030/revoke GOOGLE_API_BASE=http://127.0.0.1:4030 \
  setsid npx next dev -p 3000 >/tmp/next-dev.log 2>&1 & APP=$!
# "npx" starts next-server as a child; stop the whole group, or it keeps serving
# this run's code and settings to the next run.
trap 'kill $MOCK $MOCK_G 2>/dev/null; kill -- -$APP 2>/dev/null || kill $APP 2>/dev/null || true' EXIT
for _ in $(seq 60); do curl -s -o /dev/null http://localhost:3000/login && break; sleep 1; done

CRON_SECRET=e2e-cron-secret TWILIO_AUTH_TOKEN=test-token MOCK_TWILIO=http://127.0.0.1:4020 MOCK_GOOGLE=http://127.0.0.1:4030 PHONE_LOGIN="$PHONE_LOGIN" FOUNDER_EMAIL=founder@cuadrix-test.local SUPABASE_URL="$SB_URL" SUPABASE_PUBLISHABLE_KEY="$SB_PUB" SUPABASE_SECRET_KEY="$SB_SECRET" node e2e/click-through.mjs
