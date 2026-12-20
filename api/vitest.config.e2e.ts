import { defineConfig } from 'vitest/config';

// The e2e tests boot the whole API against a test database on the local
// shell Postgres (docker compose up -d shell-db). TEST_DATABASE_URL overrides it.
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgres://ds_shell:ds_shell@localhost:5433/ds_shell_test';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
    globalSetup: ['./test/global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      OIDC_ISSUER: 'http://localhost:4000',
      OIDC_ALLOWED_CLIENTS: 'ds-shell',
      // The DEV-ONLY fixed user stands in for a signed-in admin.
      DS_DEV_FAKE_LOGIN: 'true',
      DS_DEV_FAKE_EMAIL: 'dev.user@example.org',
      SHELL_ADMIN_EMAILS: 'dev.user@example.org',
      APP_MANIFEST_ALLOWED_ORIGINS: 'http://localhost:3103',
    },
  },
});
