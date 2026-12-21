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
# GDS_REF=<branch, tag or full commit> builds another version. A branch or tag
# is built once and kept under its name in .cache/gds/: delete that folder to
# build it again.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REF="${GDS_REF:-$(tr -d '[:space:]' <"$ROOT/scripts/lib/gds-ref")}"
# The output folder is named after REF and emptied first, so REF must be a plain git name.
if ! [[ "$REF" =~ ^[A-Za-z0-9._/-]+$ ]] || [[ "$REF" == [./-]* || "$REF" == */ || "$REF" == */.* || "$REF" == *..* ]]; then
  echo "GDS_REF must be a branch, a tag or a full commit of gds-ds, not \"$REF\"." >&2
  exit 1
fi
WORK="$ROOT/.cache/gds-src"
OUT="$ROOT/.cache/gds/$REF"
PNPM=(npx -y pnpm@10.28.0)

# Pack into a temporary folder and move it into place at the end, so a failed
# build never leaves some tarballs behind for the install to pick up.
rm -rf "$WORK" "$OUT" "$OUT.partial"
mkdir -p "$WORK" "$OUT.partial"
git -C "$WORK" init --quiet
git -C "$WORK" remote add origin https://github.com/Open-Earth-Foundation/gds-ds.git
if ! git -C "$WORK" fetch --quiet --depth 1 origin "$REF"; then
  echo "Couldn't fetch \"$REF\" from gds-ds. Use a branch, a tag or a full 40-character commit." >&2
  exit 1
fi
git -C "$WORK" checkout --quiet FETCH_HEAD
cd "$WORK"
"${PNPM[@]}" install --frozen-lockfile --silent
"${PNPM[@]}" --filter @open-earth-foundation/gds-tokens --filter @open-earth-foundation/gds-react --filter @open-earth-foundation/gds-charts build
for package in tokens react charts; do
  (cd "packages/$package" && "${PNPM[@]}" pack --pack-destination "$OUT.partial" >/dev/null)
done
mv "$OUT.partial" "$OUT"
echo "GDS from gds-ds $(git rev-parse --short HEAD), tarballs in ${OUT#"$ROOT"/}:"
ls "$OUT"
