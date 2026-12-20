import { drizzle } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Database } from './database.js';

/** Folder of the SQL migrations drizzle-kit generates (api/drizzle). */
export const MIGRATIONS_FOLDER = new URL('../../drizzle', import.meta.url)
  .pathname;

export function createDatabase(
  databaseUrl: string,
): Database & { $client: Pool } {
  return drizzle({ connection: { connectionString: databaseUrl, max: 5 } });
}

export async function runMigrations(db: Database): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}
