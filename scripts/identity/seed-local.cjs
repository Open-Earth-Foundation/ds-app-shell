/**
 * LOCAL DEVELOPMENT ONLY. Registers the DS apps as OIDC clients in a local
 * core-identity-service database, and creates three demo users: the OEF
 * admin, a city user and a developer, who owns the example partner app as if
 * they had registered it self-service.
 *
 * Runs inside the identity service's `migrate` image (docker-compose.yml,
 * service identity-seed), which has `pg` and `bcrypt` installed. It writes to
 * the identity tables directly because the admin API (/api/admin/clients/)
 * needs a signed-in admin, and its client ids are random: the apps need fixed
 * ids on a laptop. In a shared environment, use the admin API.
 *
 * Idempotent: clients are upserted (secret and redirect URIs follow the
 * environment); users are created once and never overwritten, so a password
 * changed on the identity's own page stays changed.
 */
"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcrypt");
const { Client } = require("pg");

const env = process.env;
const clientsFile = path.join(__dirname, "clients.local.json");
const { clients } = JSON.parse(fs.readFileSync(clientsFile, "utf8"));

const sha256Hex = (value) => crypto.createHash("sha256").update(value).digest("hex");
const secretVar = (clientId) => `${clientId.replace(/[^a-z0-9]/gi, "_").toUpperCase()}_CLIENT_SECRET`;

const users = [
  {
    email: env.DEMO_ADMIN_EMAIL || "admin@example.org",
    name: env.DEMO_ADMIN_NAME || "Noor Haddad",
    password: env.DEMO_ADMIN_PASSWORD,
  },
  {
    email: env.DEMO_USER_EMAIL || "elena.vidal@example.org",
    name: env.DEMO_USER_NAME || "Elena Vidal",
    password: env.DEMO_USER_PASSWORD,
  },
  {
    email: env.DEMO_DEV_EMAIL || "sam.okafor@example.org",
    name: env.DEMO_DEV_NAME || "Sam Okafor",
    password: env.DEMO_DEV_PASSWORD,
  },
];
const developerEmail = users[2].email;

async function main() {
  const db = new Client({
    host: env.DATABASE_HOST,
    port: Number(env.DATABASE_PORT || 5432),
    user: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
  });
  await db.connect();
  try {
    await db.query("BEGIN");
    for (const user of users) {
      if (!user.password) {
        console.log(`user ${user.email}: no password in the environment, skipped`);
        continue;
      }
      const hash = await bcrypt.hash(user.password, 12);
      const result = await db.query(
        `INSERT INTO "User" (user_id, email, name, password_hash, email_verified_at)
         SELECT $1::uuid, $2::varchar, $3::varchar, $4::char(60), NOW()
         WHERE NOT EXISTS (SELECT 1 FROM "User" WHERE lower(email) = lower($2::varchar))`,
        [crypto.randomUUID(), user.email, user.name, hash],
      );
      console.log(`user ${user.email}: ${result.rowCount ? "created" : "already there"}`);
    }
    const { rowCount: hasLogoColumn } = await db.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'OAuthClient' AND column_name = 'logo_uri'`,
    );
    // Self-service apps: a client's developer, and test mode (same branch).
    const { rowCount: hasOwnerColumns } = await db.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'OAuthClient' AND column_name = 'testing'`,
    );
    for (const client of clients) {
      const secret = env[secretVar(client.clientId)];
      if (!secret || secret.length < 16) {
        throw new Error(`${secretVar(client.clientId)} is missing or shorter than 16 characters.`);
      }
      const appUrl = client.appUrl.replace(/\/+$/, "");
      // The callback, and the app's home for post_logout_redirect_uri (the
      // identity service only accepts a registered redirect URI there).
      const redirectUris = [`${appUrl}/auth/callback`, `${appUrl}/`];

      const firstParty = client.firstParty ?? true;
      const { rows: written } = await db.query(
        `INSERT INTO "OAuthClient" (client_id, redirect_uri, client_secret_hash, first_party)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (client_id) DO UPDATE
           SET redirect_uri = EXCLUDED.redirect_uri,
               client_secret_hash = EXCLUDED.client_secret_hash,
               first_party = EXCLUDED.first_party,
               last_updated = NOW()
         RETURNING (xmax = 0) AS inserted`,
        [client.clientId, redirectUris[0], sha256Hex(secret), firstParty],
      );
      await db.query(`DELETE FROM "OAuthClientRedirectUri" WHERE client_id = $1`, [client.clientId]);
      for (const uri of redirectUris) {
        await db.query(
          `INSERT INTO "OAuthClientRedirectUri" (client_id, redirect_uri) VALUES ($1, $2)`,
          [client.clientId, uri],
        );
      }
      await db.query(
        `INSERT INTO "OAuthClientI18N" (client_id, language, name, description)
         VALUES ($1, 'en', $2, $3)
         ON CONFLICT (client_id, language) DO UPDATE
           SET name = EXCLUDED.name, description = EXCLUDED.description, last_updated = NOW()`,
        [client.clientId, client.name, "Local Digital Service demo client"],
      );
      // The logo on the sign-in pages: only where the identity service has the
      // column (core-identity-service branch pablo/ds-sign-in, not develop yet).
      if (hasLogoColumn) {
        await db.query(`UPDATE "OAuthClient" SET logo_uri = $2 WHERE client_id = $1`, [
          client.clientId,
          client.logoUri || null,
        ]);
      }
      // The developer's own app starts in testing, like one registered on
      // /developers/apps. Later runs keep its test mode: publishing it is the demo.
      if (hasOwnerColumns && client.owner === "developer") {
        await db.query(
          `UPDATE "OAuthClient"
              SET owner_user_id = (SELECT user_id FROM "User" WHERE lower(email) = lower($2)),
                  testing = CASE WHEN $3 THEN true ELSE testing END
            WHERE client_id = $1`,
          [client.clientId, developerEmail, written[0].inserted],
        );
      }
      console.log(`client ${client.clientId}: ${redirectUris.join(", ")}${client.owner ? ` (owned by ${developerEmail})` : ""}`);
    }

    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
