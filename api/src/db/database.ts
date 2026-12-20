import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/**
 * The injected database: Postgres through node-postgres. Tests pass PGlite
 * (in-process Postgres), which has the same query API.
 */
export type Database = NodePgDatabase;
