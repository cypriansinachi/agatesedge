#!/usr/bin/env bash
# End-to-end "launch day" test: simulates a brand-new Vercel deployment.
#   1. creates an empty database
#   2. runs the Vercel build steps (migrate → bootstrap with ADMIN_* → next build)
#   3. starts the production server on :3001
#   4. runs tests/e2e/fresh-install.spec.ts (Playwright project "fresh")
#   5. stops the server and drops the database
# Requires the local Docker stack (docker compose up -d). Usage: bash scripts/e2e-fresh-install.sh
set -euo pipefail
cd "$(dirname "$0")/.."

DB_NAME="agatesedge_fresh_e2e"
PORT="${FRESH_PORT:-3001}" # override when 3001 is busy
export DATABASE_URL="postgresql://voltmart:voltmart@localhost:5433/${DB_NAME}?schema=public"
export DATABASE_URL_UNPOOLED="$DATABASE_URL"
export FRESH_ADMIN_EMAIL="owner@agatesedge.test"
export FRESH_ADMIN_PASSWORD="ChangeMe-2026!"
export ADMIN_EMAIL="$FRESH_ADMIN_EMAIL" ADMIN_PASSWORD="$FRESH_ADMIN_PASSWORD" ADMIN_NAME="Agatesedge Owner"
export FLW_SECRET_HASH="fresh-install-hash"
export PAYMENTS_SIMULATED="true" STORAGE_DRIVER="local"
export SMTP_HOST="localhost" SMTP_PORT="1025"
export APP_URL="http://localhost:${PORT}" BETTER_AUTH_URL="http://localhost:${PORT}"
export E2E_BASE_URL="http://localhost:${PORT}"

psql_admin() { docker exec voltmart-postgres psql -U voltmart -v ON_ERROR_STOP=1 -q -c "$1"; }

cleanup() {
  [[ -n "${SERVER_PID:-}" ]] && kill "$SERVER_PID" 2>/dev/null || true
  psql_admin "DROP DATABASE IF EXISTS ${DB_NAME} WITH (FORCE)" || true
}
trap cleanup EXIT

echo "▶ Creating empty database ${DB_NAME}"
psql_admin "DROP DATABASE IF EXISTS ${DB_NAME} WITH (FORCE)"
psql_admin "CREATE DATABASE ${DB_NAME}"

echo "▶ Running the Vercel build (migrate → bootstrap → next build)"
pnpm run vercel-build

echo "▶ Starting the production server on :${PORT}"
pnpm exec next start -p "$PORT" > /tmp/agatesedge-fresh-e2e.log 2>&1 &
SERVER_PID=$!
for _ in $(seq 1 60); do curl -sf "http://localhost:${PORT}/api/health" >/dev/null && break; sleep 1; done

echo "▶ Running the launch-day journey"
pnpm exec playwright test --project=fresh --reporter=line
