#!/usr/bin/env node
/**
 * Makes a new Digital Service app from examples/app-template.
 *
 *   node scripts/new-app.mjs examples/ghgi-demo --id ghgi --name Inventory \
 *     --tagline "Create your inventory to plan and track progress" --stage Plan \
 *     --workstream GHGI --squad GHGI --icon activity --port 3101 --client ghgi-demo \
 *     --record "Inventory name"
 *
 * Then: register the OAuth client in the identity service (locally, add it to
 * scripts/identity/clients.local.json), give it a database, and register the
 * app in the shell by its address. README.md → "Plug in a new app".
 */
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const template = join(root, 'examples/app-template');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    id: { type: 'string' },
    name: { type: 'string' },
    tagline: { type: 'string' },
    stage: { type: 'string', default: 'Across the journey' },
    workstream: { type: 'string', default: 'App Shell' },
    squad: { type: 'string', default: 'App Shell' },
    icon: { type: 'string', default: 'file' },
    port: { type: 'string', default: '3100' },
    client: { type: 'string' },
    record: { type: 'string', default: 'Note' },
    force: { type: 'boolean', default: false },
  },
});

const target = positionals[0] ? resolve(positionals[0]) : null;
const stages = ['Plan', 'Implement', 'Monitor', 'Report', 'Across the journey'];
if (!target || !values.id || !values.name || !values.tagline) {
  console.error('Usage: node scripts/new-app.mjs <folder> --id <id> --name <name> --tagline <text> [--stage Plan] [--port 3104] ...');
  process.exit(1);
}
if (!/^[a-z][a-z0-9-]{1,39}$/.test(values.id)) throw new Error('--id: lower-case letters, digits and dashes, 2 to 40 characters.');
if (!stages.includes(values.stage)) throw new Error(`--stage: one of ${stages.join(', ')}.`);
if (existsSync(target) && !values.force) throw new Error(`${target} exists. Use --force to overwrite.`);

const folder = basename(target);
const client = values.client ?? folder;
const prefix = folder.replace(/[^a-z0-9]+/g, '_');
const port = values.port;

cpSync(template, target, {
  recursive: true,
  filter: (source) => !/(^|\/)(node_modules|\.next|\.env[^/]*|next-env\.d\.ts|tsconfig\.tsbuildinfo)$/.test(source.slice(template.length)),
});

const edit = (file, change) => {
  const path = join(target, file);
  writeFileSync(path, change(readFileSync(path, 'utf8')));
};
const js = (value) => JSON.stringify(value);

edit('src/ds-app.ts', (text) =>
  text
    .replace(/id: ".*?"/, `id: ${js(values.id)}`)
    .replace(/name: ".*?"/, `name: ${js(values.name)}`)
    .replace(/tagline: ".*?"/, `tagline: ${js(values.tagline)}`)
    .replace(/stage: ".*?"/, `stage: ${js(values.stage)}`)
    .replace(/workstream: ".*?"/, `workstream: ${js(values.workstream)}`)
    .replace(/ownerSquad: ".*?"/, `ownerSquad: ${js(values.squad)}`)
    .replace(/icon: ".*?"/, `icon: ${js(values.icon)}`)
    .replace(/recordLabel: ".*?"/, `recordLabel: ${js(values.record)}`)
    .replace('"http://localhost:3100"', js(`http://localhost:${port}`)),
);
edit('package.json', (text) => {
  const pkg = JSON.parse(text);
  pkg.name = folder;
  pkg.description = `${values.name}: a Digital Service app made from examples/app-template.`;
  pkg.scripts.dev = `next dev -p ${port}`;
  pkg.scripts.start = `next start -p ${port}`;
  return `${JSON.stringify(pkg, null, 2)}\n`;
});
edit('env.example', (text) =>
  text
    .replace(/^PORT=.*$/m, `PORT=${port}`)
    .replace(/^DS_OIDC_CLIENT_ID=.*$/m, `DS_OIDC_CLIENT_ID=${client}`)
    .replace(/^DS_APP_URL=.*$/m, `DS_APP_URL=http://localhost:${port}`)
    .replace(/^DS_COOKIE_PREFIX=.*$/m, `DS_COOKIE_PREFIX=${prefix}`)
    .replace(/^DATABASE_URL=.*$/m, `DATABASE_URL=postgres://${prefix}:${prefix}@localhost:5432/${prefix}`),
);
edit('README.md', (text) => text.replace(/^# .*$/m, `# ${values.name} (${folder})`));

console.log(`Made ${target.replace(`${root}/`, '')} (app ${values.id}, client ${client}, port ${port}).`);
