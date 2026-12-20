import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Pool } from "pg";

// This app's own database. No other app, the shell included, reads it.
const globalForDb = globalThis as unknown as { dsPool?: Pool };
export const db = (globalForDb.dsPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));

/** Runs migrations/*.sql once each, in name order. Called at server start. */
export async function migrate(): Promise<void> {
  await db.query("CREATE TABLE IF NOT EXISTS schema_migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const folder = join(process.cwd(), "migrations");
  const files = (await readdir(folder)).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    const done = await db.query("SELECT 1 FROM schema_migration WHERE name = $1", [file]);
    if (done.rowCount) continue;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query(await readFile(join(folder, file), "utf8"));
      await client.query("INSERT INTO schema_migration (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`[db] applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

export interface SavedRecord {
  value: string;
  updatedAt: Date;
}

export async function readRecord(ownerSub: string): Promise<SavedRecord | null> {
  const result = await db.query<{ value: string; updated_at: Date }>(
    "SELECT value, updated_at FROM record WHERE owner_sub = $1",
    [ownerSub],
  );
  const row = result.rows[0];
  return row ? { value: row.value, updatedAt: row.updated_at } : null;
}

export async function saveRecord(ownerSub: string, ownerEmail: string | null, value: string): Promise<void> {
  await db.query(
    `INSERT INTO record (owner_sub, owner_email, value) VALUES ($1, $2, $3)
     ON CONFLICT (owner_sub) DO UPDATE SET owner_email = EXCLUDED.owner_email, value = EXCLUDED.value, updated_at = now()`,
    [ownerSub, ownerEmail, value],
  );
}
