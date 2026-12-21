#!/usr/bin/env node
/**
 * Makes a new Digital Service app from examples/app-template.
 *
 *   node scripts/new-app.mjs examples/dummy-app-2 --id dummy-2 --name "Dummy app 2" \
 *     --tagline "A second example app, to show how an app joins Digital Service" \
 *     --stage Other --icon file --port 3102 --client dummy-app-2 --record Note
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

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const target = positionals[0] ? resolve(positionals[0]) : null;
const stages = ['Plan', 'Implement', 'Monitor', 'Report', 'Across the journey', 'Other'];
if (!target || !values.id || !values.name || !values.tagline) {
  fail('Usage: node scripts/new-app.mjs <folder> --id <id> --name <name> --tagline <text> [--stage Plan] [--port 3104] ...');
}
if (!/^[a-z][a-z0-9-]{1,39}$/.test(values.id)) fail('--id: lower-case letters, digits and dashes, 2 to 40 characters.');
if (!stages.includes(values.stage)) fail(`--stage: one of ${stages.join(', ')}.`);
if (!/^\d+$/.test(values.port) || Number(values.port) < 1024 || Number(values.port) > 65535) {
  fail('--port: a number from 1024 to 65535.');
}
if (existsSync(target) && !values.force) fail(`${target} exists. Use --force to overwrite.`);

const folder = basename(target);
const client = values.client ?? folder;
const prefix = folder.toLowerCase().replace(/[^a-z0-9]+/g, '_');
const port = values.port;

cpSync(template, target, {
  recursive: true,
  filter: (source) => !/(^|\/)(node_modules|\.next|\.env[^/]*|next-env\.d\.ts|tsconfig\.tsbuildinfo)$/.test(source.slice(template.length)),
});

const edit = (file, change) => {
  const path = join(target, file);
  writeFileSync(path, change(readFileSync(path, 'utf8')));
};
/** Like String.replace, but stops if the template no longer has what it replaces. */
const replaceIn = (file) => (text, pattern, replacement) => {
  if (!(typeof pattern === 'string' ? text.includes(pattern) : pattern.test(text))) {
    fail(`examples/app-template/${file} has no ${pattern}: update scripts/new-app.mjs to match the template.`);
  }
  return text.replace(pattern, () => replacement);
};
const js = (value) => JSON.stringify(value);

edit('src/ds-app.ts', (text) => {
  const replace = replaceIn('src/ds-app.ts');
  text = replace(text, /id: ".*?"/, `id: ${js(values.id)}`);
  text = replace(text, /name: ".*?"/, `name: ${js(values.name)}`);
  text = replace(text, /tagline: ".*?"/, `tagline: ${js(values.tagline)}`);
  text = replace(text, /stage: ".*?"/, `stage: ${js(values.stage)}`);
  text = replace(text, /workstream: ".*?"/, `workstream: ${js(values.workstream)}`);
  text = replace(text, /ownerSquad: ".*?"/, `ownerSquad: ${js(values.squad)}`);
  text = replace(text, /icon: ".*?"/, `icon: ${js(values.icon)}`);
  text = replace(text, /recordLabel: ".*?"/, `recordLabel: ${js(values.record)}`);
  return replace(text, '"http://localhost:3100"', js(`http://localhost:${port}`));
});
edit('package.json', (text) => {
  const pkg = JSON.parse(text);
  pkg.name = folder.toLowerCase();
  pkg.description = `${values.name}: a Digital Service app made from examples/app-template.`;
  pkg.scripts.dev = `next dev -p ${port}`;
  pkg.scripts.start = `next start -p ${port}`;
  return `${JSON.stringify(pkg, null, 2)}\n`;
});
edit('env.example', (text) => {
  const replace = replaceIn('env.example');
  text = replace(text, /^PORT=.*$/m, `PORT=${port}`);
  text = replace(text, /^DS_OIDC_CLIENT_ID=.*$/m, `DS_OIDC_CLIENT_ID=${client}`);
  text = replace(text, /^DS_APP_URL=.*$/m, `DS_APP_URL=http://localhost:${port}`);
  text = replace(text, /^DS_COOKIE_PREFIX=.*$/m, `DS_COOKIE_PREFIX=${prefix}`);
  return replace(text, /^DATABASE_URL=.*$/m, `DATABASE_URL=postgres://${prefix}:${prefix}@localhost:5432/${prefix}`);
});
edit('README.md', (text) => replaceIn('README.md')(text, /^# .*$/m, `# ${values.name} (${folder})`));

console.log(`Made ${target.replace(`${root}/`, '')} (app ${values.id}, client ${client}, port ${port}).`);
