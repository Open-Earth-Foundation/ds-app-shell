import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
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

/**
 * A developer's request to put their app on the home. They registered the
 * app's sign-in (its OAuth client) themselves, in the identity service, where
 * it starts in testing: only they can sign in. Someone not yet approved asks,
 * and the Tech Team approves or declines; an approved developer's request is
 * published at once (`review` = 'direct'), and the Tech Team can take it down.
 * `manifest` is the app's ds-app.json as it was when they asked.
 */
export const publishRequests = pgTable(
  'publish_request',
  {
    id: uuid().primaryKey().defaultRandom(),
    clientId: text('client_id').notNull(),
    appId: text('app_id').notNull(),
    appName: text('app_name').notNull(),
    developerSub: text('developer_sub').notNull(),
    developerEmail: text('developer_email'),
    developerName: text('developer_name'),
    // Who is behind the app and what it does for cities: asked the first time.
    organization: text(),
    purpose: text(),
    appUrl: text('app_url').notNull(),
    manifestUrl: text('manifest_url').notNull(),
    manifest: jsonb().notNull(),
    stage: text().notNull(),
    // 'waiting', 'published', 'declined', 'taken-down' or 'withdrawn'.
    status: text().notNull(),
    // 'review' (the Tech Team decided) or 'direct' (an approved developer).
    review: text().notNull(),
    reason: text(),
    decidedBy: text('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('publish_request_by_client').on(table.clientId),
    index('publish_request_by_status').on(table.status),
    // One waiting request per app, even when two are sent at the same moment.
    uniqueIndex('publish_request_one_waiting')
      .on(table.clientId)
      .where(sql`status = 'waiting'`),
  ],
);

export type PublishRequestRow = typeof publishRequests.$inferSelect;
export type NewPublishRequestRow = typeof publishRequests.$inferInsert;
