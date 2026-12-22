/**
 * Puts the example teams and roles back (npm run db:reset-team), for
 * `./scripts/dev.sh reset-demo`: empties the team tables, log included, then
 * writes seed-team.ts again. The App Registry and the people list stay.
 * Local demo only: it refuses a production database. Node runs the TypeScript
 * as it is (type stripping, Node 22.18 and later), so it doesn't rebuild dist/
 * under the running API.
 */
import { sql } from 'drizzle-orm';
import { envSchema } from '../config/env.ts';
import { createDatabase } from './drizzle.ts';
import { seedTeam } from './seed-team.ts';

const env = envSchema
  .pick({ DATABASE_URL: true, NODE_ENV: true })
  .parse(process.env);
if (env.NODE_ENV === 'production')
  throw new Error('db:reset-team empties the team tables: not in production.');

const db = createDatabase(env.DATABASE_URL);
await db.execute(
  sql`TRUNCATE team_change, stage_viewer, app_access, invitation, role_assignment, network_membership, city_record, organisation`,
);
// The local City user, as scripts/lib/ensure-env.sh writes it to the root .env.
console.log(
  await seedTeam(db, process.env.DEMO_USER_EMAIL ?? 'elena.vidal@example.org'),
);
await db.$client.end();
