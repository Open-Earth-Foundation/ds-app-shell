#!/usr/bin/env bash
# FALLBACK for when your GitHub token can't read GitHub Packages (no
# read:packages scope). Builds @open-earth-foundation/gds-tokens and gds-react
# from the public gds-ds repository and packs them into .cache/gds/.
# scripts/lib/install-deps.mjs uses them for a local install only; package.json
# keeps pointing at the published packages.
#
# The better fix, once: gh auth refresh -h github.com -s read:packages
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REF="${GDS_REF:-main}"   # main is the published 0.1.2 on 20 Dec 2026
WORK="$ROOT/.cache/gds-src"
OUT="$ROOT/.cache/gds"

mkdir -p "$OUT"
rm -rf "$WORK"
git clone --quiet --depth 1 --branch "$REF" https://github.com/Open-Earth-Foundation/gds-ds.git "$WORK"
cd "$WORK"
npx -y pnpm@10.28.0 install --frozen-lockfile --silent
npx -y pnpm@10.28.0 --filter @open-earth-foundation/gds-tokens --filter @open-earth-foundation/gds-react build
(cd packages/tokens && npx -y pnpm@10.28.0 pack --pack-destination "$OUT" >/dev/null)
(cd packages/react && npx -y pnpm@10.28.0 pack --pack-destination "$OUT" >/dev/null)
echo "GDS tarballs in $OUT:"
ls "$OUT"
