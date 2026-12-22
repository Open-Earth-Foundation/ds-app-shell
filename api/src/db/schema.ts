import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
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
 * OEF admin picks from to view Digital Service as someone. Roles are in
 * role_assignment (the roles proposal, below).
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

// ---- Teams and roles: the MVP proposal for roles, permissions and stages
// (18 Dec 2026), on the tables of ds-data-architecture's System and identity
// schema (schema/system.sql), cut down for the shell:
//  - a role's scope is a city record or an organisation (System projects, the
//    cohorts, aren't here yet), held in two columns rather than access_scope;
//  - an organisation scope covers the cities that are members of that network
//    (left OPEN in the schema);
//  - the change log is here, not in core-identity, until core-identity has one;
//  - names and emails stay in `person`, copied from the identity service.
// What each role may do is written in code (team/team.rules.ts), not stored.

/** A body whose people use Digital Service, such as a city network (C40, GCoM). */
export const organisations = pgTable('organisation', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  // 'network': a city network. Other kinds (a helpdesk, a partner) come later.
  kind: text().notNull().default('network'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type OrganisationRow = typeof organisations.$inferSelect;

/**
 * Digital Service's working record for one city. Name and country stand in for
 * the city's location in Reference data until the shell reads it.
 */
export const cityRecords = pgTable('city_record', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  country: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type CityRecordRow = typeof cityRecords.$inferSelect;

/** A city belonging to a city network. It gives the network's staff no access to the city's drafts. */
export const networkMemberships = pgTable(
  'network_membership',
  {
    cityRecordId: uuid('city_record_id')
      .notNull()
      .references(() => cityRecords.id),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.cityRecordId, table.organisationId] }),
  ],
);

/**
 * One person holding one role in one scope: City Manager or City User of a
 * city, Support Group Manager or Organisation Admin of an organisation. One
 * role per person per scope. The OEF Admin is not a row yet: SHELL_ADMIN_EMAILS.
 */
export const roleAssignments = pgTable(
  'role_assignment',
  {
    id: uuid().primaryKey().defaultRandom(),
    personSub: text('person_sub')
      .notNull()
      .references(() => people.sub),
    // 'city-manager', 'city-user', 'support-group-manager' or 'organisation-admin'.
    role: text().notNull(),
    cityRecordId: uuid('city_record_id').references(() => cityRecords.id),
    organisationId: uuid('organisation_id').references(
      () => organisations.id,
    ),
    // Who gave it. Null for the example data.
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'role_assignment_scope_fits_role',
      sql`(role in ('city-manager', 'city-user') and city_record_id is not null and organisation_id is null)
        or (role in ('support-group-manager', 'organisation-admin') and organisation_id is not null and city_record_id is null)`,
    ),
    uniqueIndex('role_assignment_one_per_city')
      .on(table.personSub, table.cityRecordId)
      .where(sql`city_record_id is not null`),
    uniqueIndex('role_assignment_one_per_organisation')
      .on(table.personSub, table.organisationId)
      .where(sql`organisation_id is not null`),
    index('role_assignment_by_city').on(table.cityRecordId),
    index('role_assignment_by_organisation').on(table.organisationId),
  ],
);

export type RoleAssignmentRow = typeof roleAssignments.$inferSelect;

/**
 * The Plan apps a City User edits (GHGI, CRVA, CAP), chosen by whoever invited
 * them. A City Manager has every app, so has no rows; everyone in the city
 * sees Report.
 */
export const appAccess = pgTable(
  'app_access',
  {
    roleAssignmentId: uuid('role_assignment_id')
      .notNull()
      .references(() => roleAssignments.id, { onDelete: 'cascade' }),
    application: text().notNull(),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.roleAssignmentId, table.application] }),
  ],
);

/**
 * A Support Group Manager a city's City Manager lets see the stage of the
 * city's Plan products (Draft or Ready to Report): no data, no download. The
 * city removes them at any time.
 */
export const stageViewers = pgTable(
  'stage_viewer',
  {
    cityRecordId: uuid('city_record_id')
      .notNull()
      .references(() => cityRecords.id),
    personSub: text('person_sub')
      .notNull()
      .references(() => people.sub),
    addedBy: text('added_by'),
    addedAt: timestamp('added_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.cityRecordId, table.personSub] })],
);

/**
 * An invitation to a role, by email, before the person has signed in. It is
 * accepted when someone signs in with that email (GET /me), and gives no access
 * until then. A City User's apps wait here (OPEN in the schema).
 */
export const invitations = pgTable(
  'invitation',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Lower case.
    email: text().notNull(),
    role: text().notNull(),
    cityRecordId: uuid('city_record_id').references(() => cityRecords.id),
    organisationId: uuid('organisation_id').references(
      () => organisations.id,
    ),
    applications: text().array().notNull().default(sql`'{}'::text[]`),
    // 'pending', 'accepted' or 'withdrawn'.
    status: text().notNull().default('pending'),
    roleAssignmentId: uuid('role_assignment_id').references(
      () => roleAssignments.id,
      { onDelete: 'set null' },
    ),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (table) => [
    check(
      'invitation_one_scope',
      sql`num_nonnulls(city_record_id, organisation_id) = 1`,
    ),
    uniqueIndex('invitation_one_pending_per_city')
      .on(table.email, table.cityRecordId)
      .where(sql`status = 'pending' and city_record_id is not null`),
    uniqueIndex('invitation_one_pending_per_organisation')
      .on(table.email, table.organisationId)
      .where(sql`status = 'pending' and organisation_id is not null`),
    index('invitation_pending_by_email')
      .on(table.email)
      .where(sql`status = 'pending'`),
  ],
);

export type InvitationRow = typeof invitations.$inferSelect;

/**
 * Every change to who holds which role and app, newest last. Rows are never
 * changed or deleted. The person changed is a `sub` once they have signed in,
 * an email while they are only invited.
 */
export const teamChanges = pgTable(
  'team_change',
  {
    id: uuid().primaryKey().defaultRandom(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // Who made the change. Null for the example data and for acceptances.
    actorSub: text('actor_sub'),
    cityRecordId: uuid('city_record_id').references(() => cityRecords.id),
    organisationId: uuid('organisation_id').references(
      () => organisations.id,
    ),
    subjectSub: text('subject_sub'),
    subjectEmail: text('subject_email'),
    // 'invited', 'invitation-withdrawn', 'invitation-accepted', 'role-changed',
    // 'apps-changed', 'removed', 'stage-viewer-added', 'stage-viewer-removed'.
    action: text().notNull(),
    detail: jsonb().notNull().default({}),
  },
  (table) => [
    index('team_change_by_city').on(table.cityRecordId, table.at),
    index('team_change_by_organisation').on(table.organisationId, table.at),
  ],
);

export type TeamChangeRow = typeof teamChanges.$inferSelect;
