import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import { config } from "./config.ts";

export const db = new pg.Pool({ connectionString: config.databaseUrl, max: 5 });

/** Runs migrations/*.sql once each, in name order. */
export async function migrate(): Promise<void> {
  await db.query("CREATE TABLE IF NOT EXISTS public.schema_migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const folder = join(import.meta.dirname, "..", "migrations");
  for (const file of (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort()) {
    const done = await db.query("SELECT 1 FROM public.schema_migration WHERE name = $1", [file]);
    if (done.rowCount) continue;
    await inTransaction(async (client) => {
      await client.query(await readFile(join(folder, file), "utf8"));
      await client.query("INSERT INTO public.schema_migration (name) VALUES ($1)", [file]);
    });
    console.log(`[warehouse] applied ${file}`);
  }
}

export async function inTransaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
