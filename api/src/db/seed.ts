/**
 * Seeds the App Registry with the nine Prototype Lab apps (npm run db:seed).
 * Existing rows are left alone, so it is safe to run again.
 */
import { envSchema } from '../config/env.js';
import { validateManifest } from '../registry/manifest.js';
import { manifestToRow } from '../registry/registry.types.js';
import { createDatabase } from './drizzle.js';
import { apps } from './schema.js';
import { seedApps } from './seed-apps.js';

const env = envSchema
  .pick({ DATABASE_URL: true, GHGI_DEMO_URL: true, CRVA_DEMO_URL: true })
  .parse(process.env);

const db = createDatabase(env.DATABASE_URL);
const rows = seedApps({ ghgi: env.GHGI_DEMO_URL, crva: env.CRVA_DEMO_URL }).map(
  (seed, index) => {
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
  },
);

const inserted = await db
  .insert(apps)
  .values(rows)
  .onConflictDoNothing({ target: apps.id })
  .returning({ id: apps.id });
console.log(
  `Registry seed: ${inserted.length} app(s) added, ${rows.length - inserted.length} already there.`,
);
await db.$client.end();
