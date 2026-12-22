#!/usr/bin/env node
/**
 * Installs one Node project's dependencies: node scripts/lib/install-deps.mjs <dir>
 *
 * `npm ci` when there is a lockfile, else `npm install`. GDS comes from GitHub
 * Packages, private to the OEF organisation: projects that use it (ui/, the App
 * SDK, the apps) need GITHUB_TOKEN with read:packages, which scripts/dev.sh
 * takes from the GitHub CLI.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = resolve(process.argv[2] ?? '.');
const name = dir.replace(`${root}/`, '');
const hasLock = existsSync(join(dir, 'package-lock.json'));
const npmFlags = ['--no-audit', '--no-fund', '--loglevel=error'];

const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
const usesGds = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).some((dep) =>
  dep.startsWith('@open-earth-foundation/gds-'),
);

function run(args) {
  const result = spawnSync('npm', [...args, ...npmFlags], { cwd: dir, encoding: 'utf8', env: process.env });
  return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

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
