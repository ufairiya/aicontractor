#!/usr/bin/env bash
# Runs the browser tests against a production build and a throwaway database.
set -euo pipefail
cd "$(dirname "$0")/.."

scripts/db.sh start
db_port="${DB_PORT:-5433}"
port="${E2E_PORT:-3199}"
name="aicontractor_e2e"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"
export DATABASE_URL="postgres://app@127.0.0.1:$db_port/$name"
export BETTER_AUTH_URL="http://localhost:$port"
export BETTER_AUTH_SECRET="e2e-only-secret-e2e-only-secret-e2e"

"$bin/dropdb" --if-exists -h 127.0.0.1 -p "$db_port" -U app "$name"
"$bin/createdb" -h 127.0.0.1 -p "$db_port" -U app "$name"
node_modules/.bin/drizzle-kit migrate >/dev/null
[ "${SKIP_BUILD:-}" ] || node_modules/.bin/next build

node node_modules/next/dist/bin/next start -p "$port" > .next/e2e-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
curl -s --retry 30 --retry-connrefused --retry-delay 1 -o /dev/null "$BETTER_AUTH_URL"

E2E_URL="$BETTER_AUTH_URL" node_modules/.bin/vitest run --config vitest.e2e.config.mts
if grep -iE "error|unhandled" .next/e2e-server.log; then echo "Server logged errors"; exit 1; fi
