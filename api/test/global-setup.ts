import pg from 'pg';
import { createDatabase, runMigrations } from '../src/db/drizzle.js';

/** Creates the test database if needed and migrates it. */
export default async function setup(): Promise<void> {
  const url = new URL(
    process.env.TEST_DATABASE_URL ??
      'postgres://ds_shell:ds_shell@localhost:5433/ds_shell_test',
  );
  const name = url.pathname.slice(1);
  const admin = new pg.Client({
    connectionString: Object.assign(new URL(url), { pathname: '/postgres' })
      .href,
  });
  try {
    await admin.connect();
  } catch (error) {
    throw new Error(
      `The e2e tests need Postgres at ${url.host}: run docker compose up -d shell-db. (${String(error)})`,
    );
  }
  const exists = await admin.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [name],
  );
  if (!exists.rowCount) await admin.query(`CREATE DATABASE "${name}"`);
  await admin.end();

  const db = createDatabase(url.href);
  await runMigrations(db);
  await db.$client.end();
}
