/**
 * Seeds the App Registry (npm run db:seed): the nine Prototype Lab apps and
 * the Dummy app. Seeded rows are brought back to the seed, so it is safe to
 * run again; apps an admin registered are left alone. Then the example teams
 * and roles (seed-team.ts), once, on a database that has none.
 */
import { envSchema } from '../config/env.ts';
import { validateManifest } from '../registry/manifest.ts';
import { manifestToRow } from '../registry/registry.types.ts';
import { eq, sql } from 'drizzle-orm';
import { createDatabase } from './drizzle.ts';
import { apps } from './schema.ts';
import { seedApps } from './seed-apps.ts';
import { seedTeam } from './seed-team.ts';

const env = envSchema
  .pick({ DATABASE_URL: true, DUMMY_APP_URL: true })
  .parse(process.env);

const db = createDatabase(env.DATABASE_URL);
const rows = seedApps({ dummy: env.DUMMY_APP_URL }).map((seed, index) => {
  const result = validateManifest(seed.manifest);
  if (!result.ok) {
    throw new Error(
      `Seed manifest "${seed.manifest.id}" is invalid: ${result.errors.join('; ')}`,
    );
  }
  return {
    ...manifestToRow(result.manifest, seed.manifestUrl, 'seed'),
    sortOrder: index + 1,
    installedBy: 'seed',
  };
});

// A seeded row takes the seed's values again (so a changed seed reaches an
// existing database); an app an admin registered under the same id is kept.
const written = await db
  .insert(apps)
  .values(rows)
  .onConflictDoUpdate({
    target: apps.id,
    set: {
      name: sql`excluded.name`,
      tagline: sql`excluded.tagline`,
      stage: sql`excluded.stage`,
      workstream: sql`excluded.workstream`,
      ownerSquad: sql`excluded.owner_squad`,
      status: sql`excluded.status`,
      version: sql`excluded.version`,
      entryUrl: sql`excluded.entry_url`,
      launchMode: sql`excluded.launch_mode`,
      oidcClientId: sql`excluded.oidc_client_id`,
      icon: sql`excluded.icon`,
      healthUrl: sql`excluded.health_url`,
      frontchannelLogoutUrl: sql`excluded.frontchannel_logout_url`,
      manifestUrl: sql`excluded.manifest_url`,
      manifest: sql`excluded.manifest`,
      sortOrder: sql`excluded.sort_order`,
      updatedAt: sql`now()`,
    },
    setWhere: eq(apps.source, 'seed'),
  })
  .returning({ id: apps.id });
console.log(`Registry seed: ${written.length} seeded app(s) written.`);
// The local City user, as scripts/lib/ensure-env.sh writes it to the root .env.
console.log(
  await seedTeam(db, process.env.DEMO_USER_EMAIL ?? 'elena.vidal@example.org'),
);
await db.$client.end();
