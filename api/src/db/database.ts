import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** The injected database: Postgres through node-postgres. */
export type Database = NodePgDatabase;
