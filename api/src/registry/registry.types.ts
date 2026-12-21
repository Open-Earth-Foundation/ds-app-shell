import { z } from 'zod';
import type { AppRow } from '../db/schema.ts';
import { type DsAppManifest, STAGES } from './manifest.ts';

export const APP_STATUSES = ['live', 'in-design'] as const;
export type AppStatus = (typeof APP_STATUSES)[number];

export const appIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,39}$/, 'Not an app id');

export const installAppSchema = z.strictObject({
  manifestUrl: z.string().trim().url().max(2048),
  /** The step of the journey the home shows the app under. Default: the manifest's. */
  stage: z.enum(STAGES).optional(),
});
export type InstallApp = z.infer<typeof installAppSchema>;

export const updateAppSchema = z
  .strictObject({
    status: z.enum(APP_STATUSES).optional(),
    stage: z.enum(STAGES).optional(),
  })
  .refine((body) => body.status !== undefined || body.stage !== undefined, {
    message: 'Send status, stage or both.',
  });
export type UpdateApp = z.infer<typeof updateAppSchema>;

/** An app as GET /apps returns it. */
export interface AppResponse {
  id: string;
  name: string;
  tagline: string;
  stage: DsAppManifest['stage'];
  workstream: string;
  ownerSquad: string;
  status: AppStatus;
  version: string;
  entryUrl: string | null;
  launchMode: 'link' | 'embedded';
  oidcClientId: string;
  requiredPermission: string;
  icon: string | null;
  healthUrl: string | null;
  frontchannelLogoutUrl: string | null;
  /** Where the warehouse reads the app's snapshots, and their contract (manifest `records`). */
  records: { snapshotsUrl: string; contract: string } | null;
  manifestUrl: string | null;
  source: 'seed' | 'manifest';
  sortOrder: number;
  installedAt: string;
  updatedAt: string;
}

export function toAppResponse(row: AppRow): AppResponse {
  return {
    id: row.id,
    name: row.name,
    tagline: row.tagline,
    stage: row.stage as DsAppManifest['stage'],
    workstream: row.workstream,
    ownerSquad: row.ownerSquad,
    status: row.status as AppStatus,
    version: row.version,
    entryUrl: row.entryUrl,
    launchMode: row.launchMode as 'link' | 'embedded',
    oidcClientId: row.oidcClientId,
    requiredPermission: row.requiredPermission,
    icon: row.icon,
    healthUrl: row.healthUrl,
    frontchannelLogoutUrl: row.frontchannelLogoutUrl,
    records: (row.manifest as Partial<DsAppManifest> | null)?.records ?? null,
    manifestUrl: row.manifestUrl,
    source: row.source as 'seed' | 'manifest',
    sortOrder: row.sortOrder,
    installedAt: row.installedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The registry row a manifest becomes. */
export function manifestToRow(
  manifest: DsAppManifest,
  manifestUrl: string | null,
  source: 'seed' | 'manifest',
) {
  return {
    id: manifest.id,
    name: manifest.name,
    tagline: manifest.tagline,
    stage: manifest.stage,
    workstream: manifest.workstream,
    ownerSquad: manifest.ownerSquad,
    status: manifest.status,
    version: manifest.version,
    entryUrl: manifest.entryUrl ?? null,
    launchMode: manifest.launch.mode,
    oidcClientId: manifest.auth.oidcClientId,
    requiredPermission: manifest.auth.requiredPermission ?? 'view-app',
    icon: manifest.icon ?? null,
    healthUrl: manifest.healthUrl ?? null,
    frontchannelLogoutUrl: manifest.frontchannelLogoutUrl ?? null,
    manifestUrl,
    manifest: manifest as unknown as Record<string, unknown>,
    source,
  };
}
