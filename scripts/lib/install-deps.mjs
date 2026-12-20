#!/usr/bin/env node
/**
 * Installs one Node project's dependencies: node scripts/lib/install-deps.mjs <dir>
 *
 * 1. The normal way: `npm ci` when there is a lockfile, else `npm install`,
 *    with GITHUB_TOKEN for the GDS packages on GitHub Packages (ui/.npmrc).
 * 2. If GitHub Packages refuses (401/403: the token lacks read:packages), it
 *    falls back to GDS tarballs built from the public gds-ds source
 *    (scripts/gds-from-source.sh puts them in .cache/gds/). For that install
 *    only, package.json points the GDS packages at the tarballs; package.json
 *    and the lockfile are restored afterwards, so git stays clean.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = resolve(process.argv[2] ?? '.');
const name = dir.replace(`${root}/`, '');
const hasLock = existsSync(join(dir, 'package-lock.json'));
const npmFlags = ['--no-audit', '--no-fund', '--loglevel=error'];

function run(args) {
  const result = spawnSync('npm', [...args, ...npmFlags], { cwd: dir, encoding: 'utf8', env: process.env });
  return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

// Can this token read the GDS packages? npm reports a refusal in many ways
// (E401, E403, or an ERESOLVE on "gds-react@undefined"), so ask first.
const probe = run(['view', '@open-earth-foundation/gds-react', 'version']);
const refused = !probe.ok && /E40[13]|401 Unauthorized|403 Forbidden|ENEEDAUTH/.test(probe.output);

let first = refused ? { ok: false, output: '403 Forbidden (GitHub Packages)' } : run(hasLock ? ['ci'] : ['install']);
if (!first.ok && first.output.includes("reading 'edgesOut'")) {
  // npm 10.9 peer-set bug: retry without automatic peer installs.
  first = run([hasLock ? 'ci' : 'install', '--legacy-peer-deps']);
}
if (!first.ok && hasLock && /in sync|EUSAGE/.test(first.output)) {
  // The lockfile is older than package.json (a new local package, say): update it.
  console.log(`[deps] ${name}: package-lock.json is out of date, running npm install.`);
  first = run(['install']);
}
if (first.ok) {
  console.log(`[deps] ${name}: installed`);
  process.exit(0);
}
if (!/E40[13]|401 Unauthorized|403 Forbidden/.test(first.output)) {
  console.error(first.output);
  console.error(`[deps] ${name}: npm failed (not an authentication problem, see above).`);
  process.exit(1);
}

console.log(`[deps] ${name}: GitHub Packages refused the token. Using GDS built from source (.cache/gds).`);
const cache = join(root, '.cache/gds');
const tarballs = existsSync(cache) ? readdirSync(cache).filter((f) => f.endsWith('.tgz')) : [];
const tarball = (pkg) => {
  const file = tarballs.find((f) => f.startsWith(`${pkg.replace('@', '').replace('/', '-')}-`));
  return file ? `file:${join(cache, file)}` : null;
};
const gds = {
  '@open-earth-foundation/gds-react': tarball('@open-earth-foundation/gds-react'),
  '@open-earth-foundation/gds-tokens': tarball('@open-earth-foundation/gds-tokens'),
};
if (!gds['@open-earth-foundation/gds-react'] || !gds['@open-earth-foundation/gds-tokens']) {
  console.log('[deps] Building GDS from source first (scripts/gds-from-source.sh)...');
  execFileSync(join(root, 'scripts/gds-from-source.sh'), { stdio: 'inherit' });
  execFileSync(process.execPath, [fileURLToPath(import.meta.url), dir], { stdio: 'inherit' });
  process.exit(0);
}

const pkgPath = join(dir, 'package.json');
const lockPath = join(dir, 'package-lock.json');
copyFileSync(pkgPath, `${pkgPath}.bak`);
if (hasLock) copyFileSync(lockPath, `${lockPath}.bak`);
try {
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  for (const field of ['dependencies', 'devDependencies']) {
    for (const dep of Object.keys(gds)) {
      if (pkg[field]?.[dep]) pkg[field][dep] = gds[dep];
    }
  }
  pkg.overrides = { ...(pkg.overrides ?? {}), ...gds };
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  if (hasLock) rmSync(lockPath);
  const fallback = run(['install', '--legacy-peer-deps']);
  if (!fallback.ok) {
    console.error(fallback.output);
    process.exit(1);
  }
  console.log(`[deps] ${name}: installed (GDS from source)`);
} finally {
  copyFileSync(`${pkgPath}.bak`, pkgPath);
  rmSync(`${pkgPath}.bak`);
  if (hasLock) {
    copyFileSync(`${lockPath}.bak`, lockPath);
    rmSync(`${lockPath}.bak`);
  } else if (existsSync(lockPath)) {
    // A lockfile made with local tarball paths must not be committed.
    rmSync(lockPath);
  }
}
