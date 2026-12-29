#!/usr/bin/env bash
# LOCAL DEMO DATA for the three test users in .env (OEF admin, city user,
# developer). Run by scripts/dev.sh once everything is up, and by
# `./scripts/dev.sh reset-demo`. Needs the containers.
#
#  - The shell's people list gets the test users, with the ids the identity
#    service gave them, so an OEF admin can view as the city user without that
#    user signing in first. (In real use, people appear when they sign in.)
#  - Every open "view as" ends. The view_as rows stay: they are the record.
#  - In the Dummy app, the city user has Riverton's 2025 and 2026 inventories,
#    Ready to Report (the Prototype Lab's example figures). The data warehouse
#    loads them the normal way: it reads the app's snapshots. The OEF admin
#    starts with nothing, so the demo can start the example inventory.
#  - Self-service apps start over: the demo developer's example partner app
#    (partner-app) is back in testing and nobody has agreed to it yet, their
#    other apps are deleted, and no request is waiting or decided, here or in
#    the identity service.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
set -a && . ./.env && set +a

user_row() {
  docker compose exec -T identity-db psql -At -F '|' -U identity -d identity -v email="$1" <<'SQL'
select user_id, email, coalesce(name, '') from "User" where email = :'email';
SQL
}
IFS='|' read -r ADMIN_SUB ADMIN_EMAIL ADMIN_NAME <<<"$(user_row "$DEMO_ADMIN_EMAIL")"
IFS='|' read -r USER_SUB USER_EMAIL USER_NAME <<<"$(user_row "$DEMO_USER_EMAIL")"
IFS='|' read -r DEV_SUB DEV_EMAIL DEV_NAME <<<"$(user_row "${DEMO_DEV_EMAIL:-sam.okafor@example.org}")"
if [ -z "${ADMIN_SUB:-}" ] || [ -z "${USER_SUB:-}" ]; then
  echo "demo-data: the test users aren't in the identity service yet (docker compose up identity-seed)." >&2
  exit 1
fi

sql() {
  local service="$1" db="$2"
  shift 2
  docker compose exec -T "$service" psql -q -v ON_ERROR_STOP=1 -U "$db" -d "$db" \
    -v admin_sub="$ADMIN_SUB" -v admin_email="$ADMIN_EMAIL" -v admin_name="$ADMIN_NAME" \
    -v user_sub="$USER_SUB" -v user_email="$USER_EMAIL" -v user_name="$USER_NAME" \
    -v dev_sub="${DEV_SUB:-}" -v dev_email="${DEV_EMAIL:-}" -v dev_name="${DEV_NAME:-}" "$@"
}

sql shell-db ds_shell <<'SQL'
insert into person (sub, email, name) values
  (:'admin_sub', :'admin_email', :'admin_name'),
  (:'user_sub', :'user_email', :'user_name')
on conflict (sub) do update set email = excluded.email, name = excluded.name;
update view_as set ended_at = now() where ended_at is null;
SQL
if [ -n "${DEV_SUB:-}" ]; then
  sql shell-db ds_shell <<'SQL'
insert into person (sub, email, name) values (:'dev_sub', :'dev_email', :'dev_name')
on conflict (sub) do update set email = excluded.email, name = excluded.name;
select to_regclass('publish_request') is not null as has_requests \gset
\if :has_requests
delete from publish_request;
\endif
SQL
  # Only where the identity service has self-service apps (branch pablo/ds-sign-in).
  docker compose exec -T identity-db psql -q -v ON_ERROR_STOP=1 -U identity -d identity -v dev_sub="$DEV_SUB" <<'SQL'
select exists (select 1 from information_schema.columns where table_name = 'OAuthClient' and column_name = 'testing') as has_testing \gset
\if :has_testing
delete from "OAuthClient" where owner_user_id = :'dev_sub' and client_id <> 'partner-app';
update "OAuthClient" set testing = true, publish_requested_at = null where client_id = 'partner-app';
-- Nobody has said yes to it yet, so its consent page shows again.
delete from "OAuthClientAuthz" where client_id = 'partner-app';
delete from "RefreshToken" where client_id = 'partner-app';
\endif
select to_regclass('"OAuthClientReview"') is not null as has_reviews \gset
\if :has_reviews
delete from "OAuthClientReview" where client_id = 'partner-app';
\endif
SQL
fi

sql dummy-db dummy_app <<'SQL'
-- Example figures from the Prototype Lab (data/points.json, Riverton, a simulated city).
delete from inventory where owner_sub in (:'admin_sub', :'user_sub');
with made as (
  insert into inventory (owner_sub, owner_email, city, year, status, updated_at, ready_at)
  values (:'user_sub', :'user_email', 'Riverton', 2025, 'ready', '2026-06-28 10:00Z', '2026-06-28 10:00Z'),
         (:'user_sub', :'user_email', 'Riverton', 2026, 'ready', now(), now())
  returning id, year
)
insert into inventory_sector (inventory_id, code, label, position, emissions)
select made.id, f.code, f.label, f.position, f.emissions
  from made
  join (values
    (2025, 'sta', 'Stationary energy', 0, 836100), (2025, 'tra', 'Transportation', 1, 471000), (2025, 'was', 'Waste', 2, 207300),
    (2026, 'sta', 'Stationary energy', 0, 811700), (2026, 'tra', 'Transportation', 1, 466300), (2026, 'was', 'Waste', 2, 199300)
  ) as f(year, code, label, position, emissions) on f.year = made.year;
SQL
sql dummy2-db dummy_app_2 <<'SQL'
delete from record where owner_sub in (:'admin_sub', :'user_sub');
SQL
sql partner-db partner_app <<'SQL'
select to_regclass('record') is not null as has_records \gset
\if :has_records
delete from record where owner_sub in (:'admin_sub', :'user_sub', :'dev_sub');
\endif
SQL
# The warehouse forgets both users' rows, then reads the new snapshots from the Dummy app.
sql warehouse-db warehouse <<'SQL'
select to_regclass('staging.inventory') is not null as has_warehouse \gset
\if :has_warehouse
delete from staging.inventory where owner_sub in (:'admin_sub', :'user_sub');
delete from raw.snapshot where owner_sub in (:'admin_sub', :'user_sub');
\endif
SQL
loaded="$(curl -fsS -X POST http://localhost:3200/loads -H "authorization: Bearer ${DUMMY_APP_RECORDS_KEY}" \
  -H 'content-type: application/json' -d '{"app":"dummy"}' 2>/dev/null || true)"
case "$loaded" in
  *'"loaded"'*) warehouse="the data warehouse has them" ;;
  *) warehouse="the data warehouse picks them up within a minute of starting" ;;
esac

echo "Demo data: ${ADMIN_NAME} (OEF admin) and ${USER_NAME} (city user) are in the people list; ${USER_NAME} has two Ready to Report inventories in the Dummy app, and ${warehouse}."
if [ -n "${DEV_SUB:-}" ]; then
  echo "Self-service apps: ${DEV_NAME} (developer) has the Tree planting tracker in testing, nothing asked or approved."
fi
