import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Pool, type PoolClient } from "pg";
import { CONTRACT, runContract } from "./contract";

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

export type InventoryStatus = "draft" | "ready";

export interface Inventory {
  id: string;
  city: string;
  year: number;
  status: InventoryStatus;
  updatedAt: Date;
  readyAt: Date | null;
  /** When the data warehouse read its snapshot. Null until then. */
  sentAt: Date | null;
  sectors: { code: string; label: string; emissions: number }[];
  total: number;
}

/** One person's inventories, newest year first. */
export async function listInventories(ownerSub: string): Promise<Inventory[]> {
  const { rows } = await db.query<{
    id: string;
    city: string;
    year: number;
    status: InventoryStatus;
    updated_at: Date;
    ready_at: Date | null;
    sent_at: Date | null;
    sectors: { code: string; label: string; emissions: string }[];
  }>(
    `SELECT i.id, i.city, i.year, i.status, i.updated_at, i.ready_at, s.sent_at,
            coalesce(json_agg(json_build_object('code', x.code, 'label', x.label, 'emissions', x.emissions)
                     ORDER BY x.position) FILTER (WHERE x.code IS NOT NULL), '[]') AS sectors
       FROM inventory i
       LEFT JOIN inventory_sector x ON x.inventory_id = i.id
       LEFT JOIN snapshot s ON s.inventory_id = i.id
      WHERE i.owner_sub = $1
      GROUP BY i.id, s.sent_at
      ORDER BY i.year DESC`,
    [ownerSub],
  );
  return rows.map((row) => {
    const sectors = row.sectors.map((sector) => ({ ...sector, emissions: Number(sector.emissions) }));
    return {
      id: row.id,
      city: row.city,
      year: row.year,
      status: row.status,
      updatedAt: row.updated_at,
      readyAt: row.ready_at,
      sentAt: row.sent_at,
      sectors,
      total: sectors.reduce((sum, sector) => sum + sector.emissions, 0),
    };
  });
}

/** Adds an inventory with the given figures, unless the person has one for that year. */
export async function createInventory(
  owner: { sub: string; email: string | null },
  city: string,
  year: number,
  sectors: readonly { code: string; label: string; emissions: number }[],
): Promise<void> {
  await inTransaction(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO inventory (owner_sub, owner_email, city, year) VALUES ($1, $2, $3, $4)
       ON CONFLICT (owner_sub, year) DO NOTHING RETURNING id`,
      [owner.sub, owner.email, city, year],
    );
    const id = rows[0]?.id;
    if (!id) return;
    for (const [position, sector] of sectors.entries()) {
      await client.query(
        "INSERT INTO inventory_sector (inventory_id, code, label, position, emissions) VALUES ($1, $2, $3, $4, $5)",
        [id, sector.code, sector.label, position, sector.emissions],
      );
    }
  });
}

/** Saves a draft's figures. Ready to Report inventories are locked: false. */
export async function saveDraft(ownerSub: string, inventoryId: string, figures: Record<string, number>): Promise<boolean> {
  return inTransaction(async (client) => saveFigures(client, ownerSub, inventoryId, figures));
}

async function saveFigures(
  client: PoolClient,
  ownerSub: string,
  inventoryId: string,
  figures: Record<string, number>,
): Promise<boolean> {
  const locked = await client.query(
    "SELECT 1 FROM inventory WHERE id = $1 AND owner_sub = $2 AND status = 'draft' FOR UPDATE",
    [inventoryId, ownerSub],
  );
  if (!locked.rowCount) return false;
  for (const [code, emissions] of Object.entries(figures)) {
    await client.query("UPDATE inventory_sector SET emissions = $3 WHERE inventory_id = $1 AND code = $2", [
      inventoryId,
      code,
      emissions,
    ]);
  }
  await client.query("UPDATE inventory SET updated_at = now() WHERE id = $1", [inventoryId]);
  return true;
}

/**
 * Saves the figures, locks the inventory as Ready to Report and, in the same
 * transaction, writes its snapshot: the contract's values (an outbox, so the
 * warehouse gets it even if it is down now). False if it isn't a draft of theirs.
 */
export async function markReady(ownerSub: string, inventoryId: string, figures: Record<string, number>): Promise<boolean> {
  return inTransaction(async (client) => {
    if (!(await saveFigures(client, ownerSub, inventoryId, figures))) return false;
    await client.query("UPDATE inventory SET status = 'ready', ready_at = now() WHERE id = $1", [inventoryId]);
    await writeSnapshot(client, inventoryId, ownerSub);
    return true;
  });
}

async function writeSnapshot(client: PoolClient, inventoryId: string, ownerSub: string): Promise<void> {
  const values = await runContract(client, inventoryId);
  const { rows } = await client.query<{ ready_at: Date }>("SELECT ready_at FROM inventory WHERE id = $1", [inventoryId]);
  await client.query(
    `INSERT INTO snapshot (inventory_id, owner_sub, contract, payload) VALUES ($1, $2, $3, $4)
     ON CONFLICT (inventory_id) DO NOTHING`,
    [inventoryId, ownerSub, CONTRACT, JSON.stringify({ madeReadyAt: rows[0]?.ready_at, values })],
  );
}

export interface Snapshot {
  seq: number;
  id: string;
  inventoryId: string;
  ownerSub: string;
  contract: string;
  madeReadyAt: string;
  values: Record<string, unknown>;
}

/**
 * For the warehouse: snapshots after a cursor, oldest first, marked as sent.
 * A Ready to Report inventory that has no snapshot (demo data written straight
 * into the tables) gets one first.
 */
export async function snapshotsAfter(after: number, limit: number): Promise<Snapshot[]> {
  const missing = await db.query<{ id: string; owner_sub: string }>(
    `SELECT i.id, i.owner_sub FROM inventory i LEFT JOIN snapshot s ON s.inventory_id = i.id
      WHERE i.status = 'ready' AND s.seq IS NULL ORDER BY i.ready_at`,
  );
  for (const row of missing.rows) await inTransaction((client) => writeSnapshot(client, row.id, row.owner_sub));

  const { rows } = await db.query<{
    seq: string;
    id: string;
    inventory_id: string;
    owner_sub: string;
    contract: string;
    payload: { madeReadyAt: string; values: Record<string, unknown> };
  }>(
    `UPDATE snapshot SET sent_at = coalesce(sent_at, now())
      WHERE seq IN (SELECT seq FROM snapshot WHERE seq > $1 ORDER BY seq LIMIT $2)
      RETURNING seq, id, inventory_id, owner_sub, contract, payload`,
    [after, limit],
  );
  return rows
    .map((row) => ({
      seq: Number(row.seq),
      id: row.id,
      inventoryId: row.inventory_id,
      ownerSub: row.owner_sub,
      contract: row.contract,
      madeReadyAt: row.payload.madeReadyAt,
      values: row.payload.values,
    }))
    .sort((a, b) => a.seq - b.seq);
}

async function inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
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
