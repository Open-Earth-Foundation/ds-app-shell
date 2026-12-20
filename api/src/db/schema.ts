import { integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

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
  installedAt: timestamp('installed_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type AppRow = typeof apps.$inferSelect;
export type NewAppRow = typeof apps.$inferInsert;
