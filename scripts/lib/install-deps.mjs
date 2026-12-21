#!/usr/bin/env node
/**
 * Installs one Node project's dependencies: node scripts/lib/install-deps.mjs <dir>
 *
 * Projects without GDS (api/): `npm ci` when there is a lockfile, else `npm install`.
 *
 * Projects with GDS (ui/, the App SDK, the apps) get GDS built from gds-ds at
 * the commit in scripts/lib/gds-ref (scripts/gds-from-source.sh, cached in
 * .cache/gds/<commit>/): the App SDK uses GDS's Drawer, which is on gds-ds
 * main but in no published release yet. For that install only, package.json
 * points the GDS packages at the tarballs; package.json and the lockfile are
 * restored afterwards, so git stays clean.
 *
 * DS_GDS_FROM_REGISTRY=1 installs the published GDS packages from GitHub
 * Packages instead (needs a token with read:packages). Use it once a GDS
 * release with Drawer is published.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = resolve(process.argv[2] ?? '.');
const name = dir.replace(`${root}/`, '');
const pkgPath = join(dir, 'package.json');
const lockPath = join(dir, 'package-lock.json');
const pkgBackup = `${pkgPath}.bak`;
const lockBackup = `${lockPath}.bak`;
const npmFlags = ['--no-audit', '--no-fund', '--loglevel=error'];

/** Puts back package.json and the lockfile as they were before a GDS-from-source install. */
function restorePackageFiles() {
  const hadLock = existsSync(lockBackup);
  copyFileSync(pkgBackup, pkgPath);
  rmSync(pkgBackup);
  if (hadLock) {
    copyFileSync(lockBackup, lockPath);
    rmSync(lockBackup);
  } else if (existsSync(lockPath)) {
    // A lockfile made with local tarball paths must not be committed.
    rmSync(lockPath);
  }
}

// An install stopped half-way (Ctrl-C) leaves the backups: put them back first.
if (existsSync(pkgBackup)) {
  console.log(`[deps] ${name}: putting back package.json from an install that was stopped.`);
  restorePackageFiles();
}
const hasLock = existsSync(lockPath);

const GDS_PACKAGES = [
  '@open-earth-foundation/gds-react',
  '@open-earth-foundation/gds-tokens',
  '@open-earth-foundation/gds-charts',
];

function run(args) {
  const result = spawnSync('npm', [...args, ...npmFlags], { cwd: dir, encoding: 'utf8', env: process.env });
  return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const usesGds = GDS_PACKAGES.some((dep) => pkg.dependencies?.[dep] || pkg.devDependencies?.[dep]);
const fromRegistry = ['1', 'true'].includes(process.env.DS_GDS_FROM_REGISTRY ?? '');

// ---- The normal way
if (!usesGds || fromRegistry) {
  let result = run(hasLock ? ['ci'] : ['install']);
  if (!result.ok && result.output.includes("reading 'edgesOut'")) {
    // npm 10.9 peer-set bug: retry without automatic peer installs.
    result = run([hasLock ? 'ci' : 'install', '--legacy-peer-deps']);
  }
  if (!result.ok && hasLock && /in sync|EUSAGE/.test(result.output)) {
    // The lockfile is older than package.json (a new local package, say): update it.
    console.log(`[deps] ${name}: package-lock.json is out of date, running npm install.`);
    result = run(['install']);
  }
  if (!result.ok) {
    console.error(result.output);
    if (/E40[13]|401 Unauthorized|403 Forbidden|ENEEDAUTH/.test(result.output)) {
      console.error('[deps] GitHub Packages refused the token: gh auth refresh -h github.com -s read:packages');
    }
    console.error(`[deps] ${name}: npm failed (see above).`);
    process.exit(1);
  }
  console.log(`[deps] ${name}: installed${usesGds ? ' (GDS from GitHub Packages)' : ''}`);
  process.exit(0);
}

// ---- GDS from gds-ds at the pinned commit
const ref = process.env.GDS_REF || readFileSync(join(root, 'scripts/lib/gds-ref'), 'utf8').trim();
const cache = join(root, '.cache/gds', ref);
const findTarballs = () => {
  const files = existsSync(cache) ? readdirSync(cache).filter((f) => f.endsWith('.tgz')) : [];
  const find = (dep) => files.find((f) => f.startsWith(`${dep.replace('@', '').replace('/', '-')}-`));
  return Object.fromEntries(GDS_PACKAGES.map((dep) => [dep, find(dep) ? `file:${join(cache, find(dep))}` : null]));
};
let gds = findTarballs();
if (Object.values(gds).some((path) => !path)) {
  console.log(`[deps] Building GDS from gds-ds ${ref.slice(0, 7)} (scripts/gds-from-source.sh)...`);
  execFileSync(join(root, 'scripts/gds-from-source.sh'), { stdio: 'inherit' });
  gds = findTarballs();
}
const missing = GDS_PACKAGES.filter((dep) => !gds[dep]);
if (missing.length) {
  console.error(`[deps] ${name}: no tarball for ${missing.join(', ')} in .cache/gds/${ref}. Delete that folder and try again.`);
  process.exit(1);
}

// Back up first; the install below changes both files, and restorePackageFiles puts them back.
if (hasLock) copyFileSync(lockPath, lockBackup);
copyFileSync(pkgPath, pkgBackup);
let ok = false;
try {
  const local = JSON.parse(JSON.stringify(pkg));
  for (const field of ['dependencies', 'devDependencies']) {
    for (const dep of GDS_PACKAGES) {
      if (local[field]?.[dep]) local[field][dep] = gds[dep];
    }
  }
  local.overrides = { ...(local.overrides ?? {}), ...gds };
  writeFileSync(pkgPath, `${JSON.stringify(local, null, 2)}\n`);
  if (hasLock) rmSync(lockPath);
  const result = run(['install', '--legacy-peer-deps']);
  ok = result.ok;
  if (!ok) console.error(result.output);
} finally {
  restorePackageFiles();
}
if (!ok) {
  console.error(`[deps] ${name}: npm failed (see above).`);
  process.exit(1);
}
console.log(`[deps] ${name}: installed (GDS from gds-ds ${ref.slice(0, 7)})`);
