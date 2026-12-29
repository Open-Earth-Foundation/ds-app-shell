/**
 * LOCAL STAND-IN for core-records (the DS records service, a placeholder today).
 * Not a design for it: it shows the agreed data path working end to end.
 *
 *   App (own database) → snapshot, as its contract says → raw → staging → marts → the shell
 *
 * POST /loads             an app says "something new" (its records key): read its snapshots now
 * GET  /me/inventories    the signed-in person's Ready to Report inventories: all of them for
 *                         the shell's token, only an app's own for that app's token
 * GET  /health
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { config } from "./config.ts";
import { db, migrate } from "./db.ts";
import { load, loadAll } from "./load.ts";
import { type Reader, reader } from "./shell.ts";

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
}

function bearer(request: IncomingMessage): string {
  return /^Bearer (.+)$/i.exec(request.headers.authorization ?? "")?.[1] ?? "";
}

/** A request body the caller got wrong: answered with its status, not as a failure here. */
class BadRequest extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  let text = "";
  for await (const chunk of request) {
    text += chunk;
    if (text.length > 10_000) throw new BadRequest(413, "The body is too large.");
  }
  if (!text) return {};
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new BadRequest(400, "The body must be JSON.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new BadRequest(400, "The body must be a JSON object.");
  return body as Record<string, unknown>;
}

function sameKey(sent: string, expected: string | undefined): boolean {
  if (!sent || !expected) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function myInventories({ sub, apps }: Reader) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // Row-level security: as marts_reader, with the person set, only their rows come back.
    await client.query("SET LOCAL ROLE marts_reader");
    await client.query("SELECT set_config('ds.owner_sub', $1, true)", [sub]);
    const { rows } = await client.query<{
      app_id: string;
      inventory_id: string;
      city: string;
      year: number;
      total: string;
      previous_total: string | null;
      made_ready_at: Date | null;
    }>(
      // An app reads only what it wrote; the shell reads every app's.
      `SELECT app_id, inventory_id, city, year, total, previous_total, made_ready_at
         FROM marts.inventory
        WHERE $1::text[] IS NULL OR app_id = ANY($1::text[])
        ORDER BY year DESC, city`,
      [apps],
    );
    await client.query("COMMIT");
    return rows.map((row) => ({
      app: row.app_id,
      inventoryId: row.inventory_id,
      city: row.city,
      year: row.year,
      total: Number(row.total),
      previousTotal: row.previous_total === null ? null : Number(row.previous_total),
      madeReadyAt: row.made_ready_at,
    }));
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  try {
    if (request.method === "GET" && path === "/health") {
      await db.query("SELECT 1");
      return send(response, 200, { status: "ok" });
    }
    if (request.method === "POST" && path === "/loads") {
      const body = await readJson(request);
      const app = typeof body.app === "string" ? body.app : "";
      if (!sameKey(bearer(request), config.appKeys.get(app))) return send(response, 401, { message: "Unknown app or key." });
      return send(response, 200, { data: { app, loaded: await load(app) } });
    }
    if (request.method === "GET" && path === "/me/inventories") {
      const token = bearer(request);
      const caller = token ? await reader(token) : null;
      if (!caller) return send(response, 401, { message: "Sign in with Digital Service." });
      return send(response, 200, { data: await myInventories(caller) });
    }
    return send(response, 404, { message: "Not found." });
  } catch (error) {
    if (error instanceof BadRequest) return send(response, error.status, { message: error.message });
    console.error(`[warehouse] ${request.method} ${path}: ${String(error)}`);
    return send(response, 500, { message: "Something went wrong in the data warehouse." });
  }
});

await migrate();
server.listen(config.port, () => console.log(`[warehouse] records service on http://localhost:${config.port}`));
// Besides the apps' calls: look for new snapshots now and then.
const poll = () => loadAll().catch((error: unknown) => console.warn(`[warehouse] poll: ${String(error)}`));
setTimeout(poll, 3000);
setInterval(poll, config.pollSeconds * 1000);
