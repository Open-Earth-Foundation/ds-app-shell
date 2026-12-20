#!/usr/bin/env bash
# LOCAL DEMO DATA for the two test users in .env. Run by scripts/dev.sh once
# everything is up, and by `./scripts/dev.sh reset-demo`. Needs the containers.
#
#  - The shell's people list gets both test users, with the ids the identity
#    service gave them, so an OEF admin can view as the city user without that
#    user signing in first. (In real use, people appear when they sign in.)
#  - Every open "view as" ends. The view_as rows stay: they are the record.
#  - The city user has a saved record in Inventory and Risk assessment, so
#    "view as" shows their data. The OEF admin starts with nothing saved.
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
if [ -z "${ADMIN_SUB:-}" ] || [ -z "${USER_SUB:-}" ]; then
  echo "demo-data: the test users aren't in the identity service yet (docker compose up identity-seed)." >&2
  exit 1
fi

sql() {
  local service="$1" db="$2"
  shift 2
  docker compose exec -T "$service" psql -q -v ON_ERROR_STOP=1 -U "$db" -d "$db" \
    -v admin_sub="$ADMIN_SUB" -v admin_email="$ADMIN_EMAIL" -v admin_name="$ADMIN_NAME" \
    -v user_sub="$USER_SUB" -v user_email="$USER_EMAIL" -v user_name="$USER_NAME" "$@"
}

sql shell-db ds_shell <<'SQL'
insert into person (sub, email, name) values
  (:'admin_sub', :'admin_email', :'admin_name'),
  (:'user_sub', :'user_email', :'user_name')
on conflict (sub) do update set email = excluded.email, name = excluded.name;
update view_as set ended_at = now() where ended_at is null;
SQL

record() {
  local service="$1" db="$2" value="$3"
  sql "$service" "$db" -v value="$value" <<'SQL'
delete from record where owner_sub = :'admin_sub';
insert into record (owner_sub, owner_email, value, updated_at)
values (:'user_sub', :'user_email', :'value', now())
on conflict (owner_sub) do update set owner_email = excluded.owner_email, value = excluded.value, updated_at = now();
SQL
}
record ghgi-db ghgi_demo "Riverton 2025 inventory"
record crva-db crva_demo "Riverton heat and flood risk"
sql dummy-db dummy_app <<'SQL'
delete from record where owner_sub in (:'admin_sub', :'user_sub');
SQL

echo "Demo data: ${ADMIN_NAME} (OEF admin) and ${USER_NAME} (city user) are in the people list; ${USER_NAME} has records in Inventory and Risk assessment."
