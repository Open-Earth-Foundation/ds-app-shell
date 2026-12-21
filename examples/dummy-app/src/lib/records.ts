import { timingSafeEqual } from "node:crypto";
import { APP } from "@/ds-app";

// This app and the DS data warehouse (services/records locally) share one key:
// the warehouse sends it to read /api/records/snapshots, and this app sends it
// to say "there is something new". Locally, scripts/dev.sh generates it.
const KEY = process.env.DS_RECORDS_KEY ?? "";
const RECORDS_URL = (process.env.DS_RECORDS_URL ?? "").replace(/\/+$/, "");

/** True when the request carries this app's records key. */
export function isWarehouse(request: Request): boolean {
  const sent = /^Bearer (.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!KEY || !sent) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(KEY);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Tells the warehouse an inventory was made Ready to Report, so it reads the
 * snapshot now. If the warehouse is down, nothing is lost: it also checks for
 * new snapshots every minute.
 */
export async function notifyWarehouse(): Promise<void> {
  if (!RECORDS_URL || !KEY) return;
  try {
    const response = await fetch(`${RECORDS_URL}/loads`, {
      method: "POST",
      headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ app: APP.id }),
      signal: AbortSignal.timeout(3000),
    });
    // A 401 means the keys differ (APP_RECORDS_KEYS there): the warehouse can't read the snapshots either.
    if (!response.ok) console.warn(`[records] the warehouse answered ${response.status} to "something new".`);
  } catch (error) {
    console.warn(`[records] the warehouse didn't answer; it will pick the snapshot up on its next check: ${String(error)}`);
  }
}
