import { config } from "./config.ts";
import { inventoryRow, STAGED_CONTRACTS } from "./contracts.ts";
import { db, inTransaction } from "./db.ts";
import { type RegisteredApp, registeredApp, registeredApps } from "./shell.ts";

interface Snapshot {
  seq: number;
  id: string;
  inventoryId: string;
  ownerSub: string;
  contract: string;
  madeReadyAt: string | null;
  values: Record<string, unknown>;
}

/** The app's records endpoint, if it has one, a key here, and the endpoint is on the app's own address. */
function source(app: RegisteredApp | null): { url: string; key: string } | null {
  if (!app?.records || app.status !== "live" || !app.entryUrl) return null;
  const key = config.appKeys.get(app.id);
  if (!key || !URL.canParse(app.records.snapshotsUrl) || !URL.canParse(app.entryUrl)) return null;
  // The key goes only to the app's own origin, never to an address a manifest points elsewhere.
  if (new URL(app.records.snapshotsUrl).origin !== new URL(app.entryUrl).origin) return null;
  return { url: app.records.snapshotsUrl, key };
}

const running = new Map<string, Promise<number>>();

/** Reads the app's new snapshots into raw, then staging. One load per app at a time. Returns how many. */
export function load(appId: string): Promise<number> {
  const current = running.get(appId);
  if (current) return current;
  const next = loadApp(appId).finally(() => running.delete(appId));
  running.set(appId, next);
  return next;
}

async function loadApp(appId: string): Promise<number> {
  const from = source(await registeredApp(appId));
  if (!from) return 0;
  let loaded = 0;
  for (;;) {
    const cursor = await db.query<{ last_seq: string }>("SELECT last_seq FROM raw.app_cursor WHERE app_id = $1", [appId]);
    const after = Number(cursor.rows[0]?.last_seq ?? 0);
    const url = new URL(from.url);
    url.searchParams.set("after", String(after));
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${from.key}`, accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`${appId} answered ${response.status} for its snapshots.`);
    const { data } = (await response.json()) as { data: Snapshot[] };
    // Pages until the app has nothing newer, whatever its page size. An app that
    // ignores `after` would send the same page forever: stop when no seq is new.
    if (data.length === 0 || Math.max(...data.map((snapshot) => snapshot.seq)) <= after) break;
    await inTransaction(async (client) => {
      for (const snapshot of data) {
        await client.query(
          `INSERT INTO raw.snapshot (app_id, snapshot_id, seq, contract, owner_sub, inventory_id, made_ready_at, payload)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT DO NOTHING`,
          [appId, snapshot.id, snapshot.seq, snapshot.contract, snapshot.ownerSub, snapshot.inventoryId, snapshot.madeReadyAt, snapshot.values],
        );
        const row = STAGED_CONTRACTS.has(snapshot.contract) ? inventoryRow(snapshot.values) : null;
        if (row) {
          await client.query(
            `INSERT INTO staging.inventory (app_id, snapshot_id, owner_sub, inventory_id, city, year, total,
                                            stationary_energy, transportation, waste, made_ready_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT DO NOTHING`,
            [appId, snapshot.id, snapshot.ownerSub, snapshot.inventoryId, row.city, row.year, row.total,
              row.stationaryEnergy, row.transportation, row.waste, snapshot.madeReadyAt],
          );
        } else {
          console.warn(`[warehouse] ${appId} snapshot ${snapshot.id} (${snapshot.contract}) kept in raw only.`);
        }
      }
      await client.query(
        `INSERT INTO raw.app_cursor (app_id, last_seq, last_load_at) VALUES ($1, $2, now())
         ON CONFLICT (app_id) DO UPDATE SET last_seq = GREATEST(raw.app_cursor.last_seq, EXCLUDED.last_seq), last_load_at = now()`,
        [appId, Math.max(...data.map((snapshot) => snapshot.seq))],
      );
    });
    loaded += data.length;
  }
  if (loaded) console.log(`[warehouse] loaded ${loaded} snapshot(s) from ${appId}.`);
  return loaded;
}

/** Every live app with a records endpoint and a key here. */
export async function loadAll(): Promise<void> {
  for (const app of await registeredApps()) {
    if (!source(app)) continue;
    await load(app.id).catch((error: unknown) => console.warn(`[warehouse] ${app.id}: ${String(error)}`));
  }
}
