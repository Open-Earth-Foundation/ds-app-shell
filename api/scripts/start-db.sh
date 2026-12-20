#!/usr/bin/env bash
# Starts the shell API's local Postgres (the App Registry) in Docker, on port
# 5433, with the values in env.example. Uses the root docker-compose.yml.
set -euo pipefail
cd "$(dirname "$0")/../.."
docker compose up -d --wait shell-db
echo "Shell database: postgres://ds_shell:ds_shell@localhost:5433/ds_shell"
