#!/usr/bin/env bash
# One command for the local Digital Service demo:
#
#   ./scripts/dev.sh          start everything (Ctrl-C stops the apps; the containers keep running)
#   ./scripts/dev.sh stop     stop the containers too
#   ./scripts/dev.sh reset-demo   before a demo: remove apps registered by address, reset the seeded apps,
#                                 end any "view as", put back the test users' demo data, the
#                                 developer's apps (the partner app in testing, nothing asked or approved)
#                                 and the example teams and roles
#
# It starts Postgres for the shell, each example app and the data warehouse,
# the identity service (core-identity-service, develop) with its own database,
# registers the OAuth clients and three test users, installs dependencies,
# migrates and seeds the App Registry, then runs the shell API (3001), the
# shell UI (3000), the Dummy app (3101), Dummy app 2 (3102), the example
# partner app (3103, a developer's own app) and the records service that loads
# the warehouse (3200).
#
# Nothing here uses the DS AWS account. Secrets are generated into .env
# (git-ignored) the first time.
#
# Options (environment variables):
#   DS_DEV_FAKE_LOGIN=true   DEV ONLY: no identity service; "Sign in" signs in a fixed test user.
#   DS_REBUILD_IDENTITY=1    rebuild the identity image (it is built once, then reused).
#   IDENTITY_BUILD_CONTEXT   build identity from elsewhere than develop: a local checkout
#                            (../core-identity-service) or a branch (<git URL>#pablo/ds-sign-in). Can go in .env.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
LOGS="$ROOT/.dev/logs"
mkdir -p "$LOGS"
FAKE="${DS_DEV_FAKE_LOGIN:-false}"

say() { printf '\033[1m[dev]\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m[dev] %s\033[0m\n' "$*" >&2; exit 1; }

DBS=(shell-db dummy-db dummy2-db partner-db warehouse-db)
IDENTITY=(identity-db identity-migrate identity-seed identity)
APPS=(examples/dummy-app examples/dummy-app-2 examples/partner-app)

case "${1:-}" in
  "") ;;
  stop)
    docker compose stop
    exit 0
    ;;
  reset-demo)
    [ -n "$(docker compose ps -q shell-db 2>/dev/null)" ] ||
      die "The containers aren't running. Start everything with ./scripts/dev.sh first."
    docker compose exec -T shell-db psql -q -v ON_ERROR_STOP=1 -U ds_shell -d ds_shell -c "DELETE FROM app WHERE source = 'manifest'; UPDATE app SET status = CASE WHEN id = 'dummy' THEN 'live' ELSE 'in-design' END, stage = manifest->>'stage', updated_at = now() WHERE source = 'seed';" ||
      die "Resetting the App Registry failed (above)."
    say "App Registry reset: the nine Prototype Lab apps in design, the Dummy app live, nothing registered by address."
    if [ "${DS_DEV_FAKE_LOGIN:-false}" != "true" ]; then
      scripts/lib/demo-data.sh || die "Resetting the demo data failed (above)."
    fi
    # After demo-data.sh, which puts the city user in the people list: the
    # example teams give them their role in Riverton straight away.
    (cd api && set -a && . ./.env && set +a && npm run --silent db:reset-team) ||
      die "Resetting the example teams failed (above)."
    say "Example teams and roles reset: four cities, two networks, the changes log as seeded."
    say "Reload the home."
    exit 0
    ;;
  *)
    die "Unknown command: $1. Use ./scripts/dev.sh, ./scripts/dev.sh stop or ./scripts/dev.sh reset-demo."
    ;;
esac

# ---- Checks
node_ok() { node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null; }
if ! node_ok; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # nvm doesn't support set -e or set -u. A failed install is reported just below.
    set +eu
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh"
    nvm use 22 >/dev/null 2>&1 || nvm install 22 >/dev/null
    set -eu
  fi
  node_ok || die "Node 22 or later is needed (you have $(node -v 2>/dev/null || echo none)). Install it, or install nvm."
fi
docker info >/dev/null 2>&1 || die "Docker isn't running. Start Docker Desktop and try again."
docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is needed (docker compose)."
for port in 3000 3001 3101 3102 3103 3200; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    die "Port $port is in use. Stop what runs there (lsof -iTCP:$port) and try again."
  fi
done

# GDS comes from GitHub Packages, private to the OEF organisation (read:packages). The
# token goes to the installs only (install_deps), not to the processes started below.
NPM_TOKEN="${GITHUB_TOKEN:-}"
if [ -z "$NPM_TOKEN" ] && command -v gh >/dev/null 2>&1; then
  NPM_TOKEN="$(gh auth token 2>/dev/null || true)"
fi

# ---- 1. Local secrets (.env, once)
"$ROOT/scripts/lib/ensure-env.sh"

# ---- 2. Containers, in the background while dependencies install
SERVICES=("${DBS[@]}")
if [ "$FAKE" = "true" ]; then
  say "DS_DEV_FAKE_LOGIN=true: no identity service. DEV ONLY."
else
  SERVICES+=("${IDENTITY[@]}")
fi
# --remove-orphans: containers of databases this file no longer has (their volumes stay).
UP_FLAGS=(-d --remove-orphans)
[ "${DS_REBUILD_IDENTITY:-}" = "1" ] && UP_FLAGS+=(--build)
if [ "$FAKE" != "true" ] && ! docker image inspect ds-local/core-identity-service:release >/dev/null 2>&1; then
  say "Building the identity service from core-identity-service (first run only, a few minutes)."
fi
say "Starting containers: ${SERVICES[*]}"
docker compose up "${UP_FLAGS[@]}" "${SERVICES[@]}" >"$LOGS/compose.log" 2>&1 &
COMPOSE_PID=$!

# ---- 3. Dependencies: the SDK first (the others copy it), then the rest in parallel
stamp() {
  local files=("$1/package.json")
  [ -f "$1/package-lock.json" ] && files+=("$1/package-lock.json")
  cat "${files[@]}" | shasum | cut -c1-40
}
# Installs a project's dependencies unless its package files are the same as at
# its last install.
install_deps() {
  local dir="$1"
  local mark="$dir/node_modules/.ds-dev-stamp"
  local log
  log="$LOGS/install-$(basename "$dir").log"
  if [ -f "$mark" ] && [ "$(cat "$mark")" = "$(stamp "$dir")" ]; then
    return 0
  fi
  if [ -z "$NPM_TOKEN" ] && grep -q '"@open-earth-foundation/gds-' "$dir/package.json"; then
    echo "$dir uses GDS, which is on GitHub Packages: sign in with gh auth login, then" \
      "gh auth refresh -h github.com -s read:packages (or set GITHUB_TOKEN)." >&2
    return 1
  fi
  GITHUB_TOKEN="$NPM_TOKEN" node "$ROOT/scripts/lib/install-deps.mjs" "$dir" >"$log" 2>&1 || { cat "$log"; return 1; }
  stamp "$dir" >"$mark"
}
say "Installing dependencies (logs in .dev/logs)"
install_deps packages/app-sdk || die "Installing packages/app-sdk failed."
(cd packages/app-sdk && npm run build --silent) || die "Building the App SDK failed."
PIDS=()
for dir in api ui services/records "${APPS[@]}"; do
  install_deps "$dir" &
  PIDS+=($!)
done
for pid in "${PIDS[@]}"; do wait "$pid" || die "Installing dependencies failed (see above)."; done
# Copy the freshly built SDK into each app (npm copies file: packages once, at install).
for dir in ui "${APPS[@]}"; do
  target="$dir/node_modules/@open-earth-foundation/ds-app-sdk"
  rm -rf "$target" && mkdir -p "$target"
  cp -R packages/app-sdk/package.json packages/app-sdk/README.md packages/app-sdk/dist packages/app-sdk/styles "$target/"
done

# ---- 4. Env files for each app, from .env
DS_DEV_FAKE_LOGIN="$FAKE" node scripts/lib/write-env.mjs

# ---- 5. Wait for the containers, then the App Registry's database
wait "$COMPOSE_PID" || { cat "$LOGS/compose.log"; die "Starting the containers failed (above)."; }
say "Waiting for the databases"
healthy() { [ "$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q "$1")" 2>/dev/null)" = "healthy" ]; }
for svc in "${DBS[@]}"; do
  for _ in $(seq 1 90); do
    healthy "$svc" && break
    sleep 1
  done
  healthy "$svc" || { docker compose logs "$svc" | tail -20; die "The database $svc isn't ready after 90 seconds (above)."; }
done
if [ "$FAKE" != "true" ]; then
  say "Waiting for the identity service (migrations, clients and test users)"
  seed_container="$(docker compose ps -a -q identity-seed)"
  [ -n "$seed_container" ] || { cat "$LOGS/compose.log"; die "The identity-seed container wasn't created (above)."; }
  seed_status="$(docker wait "$seed_container")"
  if [ "$seed_status" != "0" ]; then
    docker compose logs identity-migrate identity-seed | tail -40
    die "Registering the OAuth clients failed (above)."
  fi
  for _ in $(seq 1 120); do
    curl -fsS http://localhost:4000/api/health/ >/dev/null 2>&1 && break
    sleep 1
  done
  curl -fsS http://localhost:4000/api/health/ >/dev/null 2>&1 || { docker compose logs identity | tail -40; die "The identity service didn't start (above)."; }
fi
say "Migrating and seeding the App Registry"
(
  cd api
  set -a && . ./.env && set +a
  npx drizzle-kit migrate >"$LOGS/api-migrate.log" 2>&1 || { cat "$LOGS/api-migrate.log"; exit 1; }
  npm run --silent db:seed >"$LOGS/api-seed.log" 2>&1 || { cat "$LOGS/api-seed.log"; exit 1; }
) || die "Migrating the App Registry failed (above)."

# ---- 6. Run everything; Ctrl-C stops it all
trap 'trap - INT TERM EXIT; say "Stopping"; kill 0 2>/dev/null; exit 0' INT TERM EXIT
run() {
  local name="$1" dir="$2"
  shift 2
  ( cd "$dir" && exec "$@" ) 2>&1 | tee "$LOGS/$name.log" | awk -v p="$(printf '%-9s' "$name")" '{ print "\033[2m" p "\033[0m " $0; fflush() }' &
}
run api api npm run start:dev
run shell ui npx next dev -p 3000
run dummy examples/dummy-app npm run dev
run dummy-2 examples/dummy-app-2 npm run dev
run partner examples/partner-app npm run dev
run records services/records npm run dev

URLS=(http://localhost:3001/health http://localhost:3000/ http://localhost:3101/api/health
  http://localhost:3102/api/health http://localhost:3103/api/health http://localhost:3200/health)
answers() { curl -fsS -o /dev/null "$1" 2>/dev/null; }
all_up() {
  local url
  for url in "${URLS[@]}"; do answers "$url" || return 1; done
}
for _ in $(seq 1 180); do
  all_up && break
  sleep 1
done
if ! all_up; then
  for url in "${URLS[@]}"; do
    answers "$url" || say "Not answering after 3 minutes: $url (its log is in .dev/logs)."
  done
fi

if [ "$FAKE" != "true" ]; then
  scripts/lib/demo-data.sh >"$LOGS/demo-data.log" 2>&1 || { cat "$LOGS/demo-data.log"; say "Demo data not loaded (above); the rest runs."; }
fi

set -a && . ./.env && set +a
cat <<EOF

  Digital Service is running.

  Shell              http://localhost:3000
  Shell API          http://localhost:3001/apps
  Dummy app          http://localhost:3101   (registered: example inventories, sends them to the data warehouse)
  Dummy app 2        http://localhost:3102   (for the live install: register http://localhost:3102 on /admin/apps)
  Partner app        http://localhost:3103   (a developer's own app, in testing: they put it on the home from /developers/apps)
  Data warehouse     http://localhost:3200   (records service; warehouse database on localhost:5438)
EOF
if [ "$FAKE" = "true" ]; then
  cat <<EOF
  Sign in            DEV ONLY: "Sign in" signs in a fixed test user, dev.user@example.org (an admin).
EOF
else
  cat <<EOF
  Identity           http://localhost:4000

  Test users (local only, from .env):
    OEF admin        ${DEMO_ADMIN_EMAIL}   ${DEMO_ADMIN_PASSWORD}
    City user        ${DEMO_USER_EMAIL}   ${DEMO_USER_PASSWORD}
    Developer        ${DEMO_DEV_EMAIL}   ${DEMO_DEV_PASSWORD}
EOF
fi
cat <<EOF

  Logs: .dev/logs.  Ctrl-C stops the apps; ./scripts/dev.sh stop stops the containers.

EOF
wait
