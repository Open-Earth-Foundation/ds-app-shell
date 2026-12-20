#!/usr/bin/env bash
# Builds @open-earth-foundation/gds-tokens, gds-react and gds-charts from the public gds-ds
# repository, at the commit in scripts/lib/gds-ref, and packs them into
# .cache/gds/<commit>/. scripts/lib/install-deps.mjs installs those tarballs;
# package.json keeps pointing at the published packages.
#
# Why: the App SDK's apps menu uses GDS's Drawer, which is on gds-ds main
# (merged 11 Dec 2026) but not in a published release yet (0.1.2, 18 Nov 2026,
# has no Drawer). Once a release with Drawer is published, raise the GDS
# version in package.json and install with DS_GDS_FROM_REGISTRY=1.
#
# GDS_REF=<branch, tag or full commit> builds another version.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REF="${GDS_REF:-$(tr -d '[:space:]' <"$ROOT/scripts/lib/gds-ref")}"
WORK="$ROOT/.cache/gds-src"
OUT="$ROOT/.cache/gds/$REF"
PNPM=(npx -y pnpm@10.28.0)

rm -rf "$WORK" "$OUT"
mkdir -p "$WORK" "$OUT"
git -C "$WORK" init --quiet
git -C "$WORK" remote add origin https://github.com/Open-Earth-Foundation/gds-ds.git
git -C "$WORK" fetch --quiet --depth 1 origin "$REF"
git -C "$WORK" checkout --quiet FETCH_HEAD
cd "$WORK"
"${PNPM[@]}" install --frozen-lockfile --silent
"${PNPM[@]}" --filter @open-earth-foundation/gds-tokens --filter @open-earth-foundation/gds-react --filter @open-earth-foundation/gds-charts build
(cd packages/tokens && "${PNPM[@]}" pack --pack-destination "$OUT" >/dev/null)
(cd packages/react && "${PNPM[@]}" pack --pack-destination "$OUT" >/dev/null)
(cd packages/charts && "${PNPM[@]}" pack --pack-destination "$OUT" >/dev/null)
echo "GDS from gds-ds $(git rev-parse --short HEAD), tarballs in ${OUT#"$ROOT"/}:"
ls "$OUT"
