#!/usr/bin/env bash
# Builds the shell's Docker images with ui/Dockerfile and api/Dockerfile:
#
#   scripts/docker-build.sh          # ds-shell-ui:local and ds-shell-api:local
#   scripts/docker-build.sh ui       # one of them (ui or api)
#   TAG=dev scripts/docker-build.sh  # another tag
#
# ui/ uses two things from outside ui/: the App SDK (packages/app-sdk) and GDS
# built from gds-ds at the commit in scripts/lib/gds-ref (see ui/Dockerfile).
# This script passes both as named build contexts, and builds the GDS tarballs
# first if .cache/gds/<commit>/ doesn't have them yet. No registry token needed.
#
# Needs Docker with buildx (Docker Desktop has it).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

TAG="${TAG:-local}"
TARGETS=("$@")
[ ${#TARGETS[@]} -eq 0 ] && TARGETS=(ui api)
for target in "${TARGETS[@]}"; do
  case "$target" in
    ui | api) ;;
    *)
      echo "Unknown image: $target (use ui or api)." >&2
      exit 1
      ;;
  esac
done

if ! docker buildx version >/dev/null 2>&1; then
  echo "docker buildx is missing: install Docker Desktop or the buildx plugin." >&2
  exit 1
fi

for target in "${TARGETS[@]}"; do
  case "$target" in
    ui)
      REF="${GDS_REF:-$(tr -d '[:space:]' <scripts/lib/gds-ref)}"
      GDS=".cache/gds/$REF"
      if ! ls "$GDS"/open-earth-foundation-gds-react-*.tgz >/dev/null 2>&1; then
        echo "[docker] Building GDS from gds-ds ${REF:0:7} (scripts/gds-from-source.sh)..."
        GDS_REF="$REF" scripts/gds-from-source.sh
      fi
      echo "[docker] ds-shell-ui:$TAG"
      docker buildx build --load \
        --build-context app-sdk=packages/app-sdk \
        --build-context "gds=$GDS" \
        -t "ds-shell-ui:$TAG" ui
      ;;
    api)
      echo "[docker] ds-shell-api:$TAG"
      docker buildx build --load -t "ds-shell-api:$TAG" api
      ;;
  esac
done
