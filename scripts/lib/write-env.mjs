#!/usr/bin/env node
/**
 * Writes the local env files of the shell and the example apps from the root
 * .env (made by scripts/lib/ensure-env.sh). Run by scripts/dev.sh.
 * Files are git-ignored and readable by you only.
 */
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const env = Object.fromEntries(
  readFileSync(join(root, '.env'), 'utf8')
    .split('\n')
    .filter((line) => /^[A-Z0-9_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
const need = (key) => {
  if (!env[key]) {
    console.error(`[env] ${key} is missing from .env. Delete .env and run scripts/dev.sh again.`);
    process.exit(1);
  }
  return env[key];
};

const ISSUER = process.env.DS_OIDC_ISSUER ?? 'http://localhost:4000';
const SHELL_URL = 'http://localhost:3000';
const SHELL_API_URL = 'http://localhost:3001';
const RECORDS_URL = 'http://localhost:3200';
const fakeLogin = process.env.DS_DEV_FAKE_LOGIN === 'true';

const files = {
  'api/.env': {
    PORT: '3001',
    DATABASE_URL: 'postgres://ds_shell:ds_shell@localhost:5433/ds_shell',
    OIDC_ISSUER: ISSUER,
    OIDC_ALLOWED_CLIENTS: 'ds-shell',
    SHELL_ADMIN_EMAILS: [process.env.SHELL_ADMIN_EMAILS ?? need('DEMO_ADMIN_EMAIL'), fakeLogin ? 'dev.user@example.org' : '']
      .filter(Boolean)
      .join(','),
    // 3101-3103: the example apps. 3104: the app made in the guide's Quick start.
    // 3199: the self-service e2e test's own app.
    APP_MANIFEST_ALLOWED_ORIGINS: 'http://localhost:3101,http://localhost:3102,http://localhost:3103,http://localhost:3104,http://localhost:3199',
    DUMMY_APP_URL: 'http://localhost:3101',
    DS_DEV_FAKE_LOGIN: String(fakeLogin),
  },
  'ui/.env.local': {
    DS_OIDC_ISSUER: ISSUER,
    DS_OIDC_CLIENT_ID: 'ds-shell',
    DS_OIDC_CLIENT_SECRET: need('DS_SHELL_CLIENT_SECRET'),
    DS_APP_URL: SHELL_URL,
    DS_COOKIE_PREFIX: 'ds_shell',
    DS_SESSION_SECRET: need('DS_SHELL_SESSION_SECRET'),
    DS_DEV_FAKE_LOGIN: String(fakeLogin),
    SHELL_API_URL,
    RECORDS_URL,
  },
  'services/records/.env.local': {
    PORT: '3200',
    DATABASE_URL: 'postgres://warehouse:warehouse@localhost:5438/warehouse',
    SHELL_API_URL,
    APP_RECORDS_KEYS: `dummy=${need('DUMMY_APP_RECORDS_KEY')}`,
    POLL_SECONDS: '60',
  },
};

const apps = [
  { dir: 'examples/dummy-app', client: 'dummy-app', key: 'DUMMY_APP', port: 3101, db: 'dummy_app', dbPort: 5436, records: true },
  { dir: 'examples/dummy-app-2', client: 'dummy-app-2', key: 'DUMMY_APP_2', port: 3102, db: 'dummy_app_2', dbPort: 5437 },
  // A developer's own app: its client is theirs, registered self-service (seeded locally, in testing).
  { dir: 'examples/partner-app', client: 'partner-app', key: 'PARTNER_APP', port: 3103, db: 'partner_app', dbPort: 5439 },
];
for (const app of apps) {
  files[`${app.dir}/.env.local`] = {
    PORT: String(app.port),
    DS_OIDC_ISSUER: ISSUER,
    DS_OIDC_CLIENT_ID: app.client,
    DS_OIDC_CLIENT_SECRET: need(`${app.key}_CLIENT_SECRET`),
    DS_APP_URL: `http://localhost:${app.port}`,
    DS_COOKIE_PREFIX: app.client.replace(/-/g, '_'),
    DS_SESSION_SECRET: need(`${app.key}_SESSION_SECRET`),
    DS_DEV_FAKE_LOGIN: String(fakeLogin),
    DS_SHELL_URL: SHELL_URL,
    DS_SHELL_API_URL: SHELL_API_URL,
    DATABASE_URL: `postgres://${app.db}:${app.db}@localhost:${app.dbPort}/${app.db}`,
    ...(app.records ? { DS_RECORDS_URL: RECORDS_URL, DS_RECORDS_KEY: need(`${app.key}_RECORDS_KEY`) } : {}),
  };
}

let written = 0;
for (const [file, values] of Object.entries(files)) {
  const path = join(root, file);
  if (!existsSync(dirname(path))) continue;
  const body = Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  // mode applies to a new file only; chmod keeps an existing one private too.
  writeFileSync(path, `# Written by scripts/dev.sh from the root .env. Don't edit: change .env or the script.\n${body}\n`, {
    mode: 0o600,
  });
  chmodSync(path, 0o600);
  written += 1;
}
console.log(`[env] wrote ${written} env files`);
