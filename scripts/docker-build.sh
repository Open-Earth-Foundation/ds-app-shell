#!/usr/bin/env bash
# Builds the shell's Docker images with ui/Dockerfile and api/Dockerfile:
#
#   scripts/docker-build.sh          # ds-shell-ui:local and ds-shell-api:local
#   scripts/docker-build.sh ui       # one of them (ui or api)
#   TAG=dev scripts/docker-build.sh  # another tag
#
# ui/ uses the App SDK from outside ui/ (packages/app-sdk): this script passes it
# as a named build context (see ui/Dockerfile). GDS comes from GitHub Packages,
# so the UI build needs a token with read:packages: GITHUB_TOKEN, or the GitHub
# CLI's token. It goes in as a BuildKit secret and stays out of the image.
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
      if [ -z "${GITHUB_TOKEN:-}" ] && command -v gh >/dev/null 2>&1; then
        GITHUB_TOKEN="$(gh auth token 2>/dev/null || true)"
      fi
      if [ -z "${GITHUB_TOKEN:-}" ]; then
        echo "The UI image needs GDS from GitHub Packages: set GITHUB_TOKEN, or sign in with gh auth login" \
          "and run gh auth refresh -h github.com -s read:packages." >&2
        exit 1
      fi
      echo "[docker] ds-shell-ui:$TAG"
      GITHUB_TOKEN="$GITHUB_TOKEN" docker buildx build --load \
        --build-context app-sdk=packages/app-sdk \
        --secret id=github_token,env=GITHUB_TOKEN \
        -t "ds-shell-ui:$TAG" ui
      ;;
    api)
      echo "[docker] ds-shell-api:$TAG"
      docker buildx build --load -t "ds-shell-api:$TAG" api
      ;;
  esac
done
