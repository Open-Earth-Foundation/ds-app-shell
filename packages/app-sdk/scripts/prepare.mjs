#!/usr/bin/env node
/**
 * npm's "prepare" for the App SDK: builds dist/, which isn't in git.
 *
 * The shell and the example apps depend on this folder
 * ("file:../packages/app-sdk") with install-links, so `npm install` in one of
 * them packs this folder the way npm would publish it, and runs this script here
 * first. On a fresh clone the SDK's own dependencies aren't installed yet, so it
 * installs them, with --ignore-scripts so this script doesn't run again inside
 * that install.
 *
 * It does nothing when there is nothing to build (a copy without src/, as in
 * ui/Dockerfile's dependencies stage), or when dist/ is newer than everything it
 * is built from. That also keeps scripts/dev.sh's parallel installs from
 * building it at the same time: dev.sh builds it once before them.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sdk = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (...parts) => join(sdk, ...parts);

if (!existsSync(at('src'))) process.exit(0);

/** Modification times of a file, or of every file under a folder. */
function times(path) {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [statSync(path).mtimeMs];
  return readdirSync(path).flatMap((name) => times(join(path, name)));
}

const inputs = ['src', 'package.json', 'tsconfig.json', 'tsconfig.build.json'].flatMap((p) => times(at(p)));
const outputs = existsSync(at('dist', 'index.js')) ? times(at('dist')) : [];
if (outputs.length > 0 && Math.min(...outputs) > Math.max(...inputs)) process.exit(0);

function run(args) {
  const result = spawnSync('npm', args, {
    cwd: sdk,
    stdio: 'inherit',
    env: process.env,
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (!existsSync(at('node_modules', 'typescript'))) {
  console.log("[ds-app-sdk] Installing the SDK's own dependencies to build it.");
  run(['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
}
run(['run', 'build']);
