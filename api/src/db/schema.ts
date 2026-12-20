import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * The App Registry: one row per Digital Service app the shell knows about.
 *
 * The columns are the manifest's fields the shell reads (ds-app.json v0, see
 * schemas/app-manifest/v0/). `manifest` keeps the whole document as it was
 * fetched, so a field the shell does not read yet is not lost. `status` starts
 * as the manifest says and an OEF admin can change it.
 */
export const apps = pgTable('app', {
  id: text().primaryKey(),
  name: text().notNull(),
  tagline: text().notNull(),
  stage: text().notNull(),
  workstream: text().notNull(),
  ownerSquad: text('owner_squad').notNull(),
  status: text().notNull(),
  version: text().notNull(),
  entryUrl: text('entry_url'),
  launchMode: text('launch_mode').notNull().default('link'),
  oidcClientId: text('oidc_client_id').notNull(),
  requiredPermission: text('required_permission').notNull().default('view-app'),
  icon: text(),
  healthUrl: text('health_url'),
  frontchannelLogoutUrl: text('frontchannel_logout_url'),
  // Where the manifest came from. Null for seeded entries that have no app yet.
  manifestUrl: text('manifest_url'),
  manifest: jsonb().notNull(),
  // Launcher order: journey order from the Prototype Lab, new installs last.
  sortOrder: integer('sort_order').notNull(),
  // 'seed' or 'manifest'.
  source: text().notNull(),
  installedBy: text('installed_by'),
  installedAt: timestamp('installed_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type AppRow = typeof apps.$inferSelect;
export type NewAppRow = typeof apps.$inferInsert;

/**
 * People who have used Digital Service: written by GET /me on each visit, with
 * the name and email the identity service gave that time. It is the list an
 * OEF admin picks from to view Digital Service as someone. Roles come later
 * (CC-1428); this table holds none.
 */
export const people = pgTable('person', {
  // Identity user id (OIDC `sub`).
  sub: text().primaryKey(),
  email: text(),
  name: text(),
  firstSeenAt: timestamp('first_seen_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type PersonRow = typeof people.$inferSelect;

/**
 * "View as": an OEF admin sees Digital Service as another person, read only,
 * for a limited time. One row per view. Rows are never deleted: they are the
 * record of who viewed as whom, and when.
 */
export const viewAs = pgTable(
  'view_as',
  {
    id: uuid().primaryKey().defaultRandom(),
    actorSub: text('actor_sub').notNull(),
    actorEmail: text('actor_email'),
    targetSub: text('target_sub')
      .notNull()
      .references(() => people.sub),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    // Set when the admin stops viewing or starts another view.
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (table) => [
    index('view_as_open_by_actor')
      .on(table.actorSub)
      .where(sql`ended_at is null`),
  ],
);

export type ViewAsRow = typeof viewAs.$inferSelect;
