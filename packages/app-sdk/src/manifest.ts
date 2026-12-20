/**
 * ds-app.json v0: what an app tells the App Shell about itself. The contract
 * is the JSON Schema in ds-app-shell (schemas/app-manifest/v0/); this type
 * follows it.
 */
export type DsStage = 'Plan' | 'Implement' | 'Monitor' | 'Report' | 'Across the journey' | 'Other';

export interface DsAppManifest {
  $schema?: string;
  manifestVersion: '0';
  id: string;
  name: string;
  tagline: string;
  stage: DsStage;
  workstream: string;
  ownerSquad: string;
  status: 'live' | 'in-design';
  version: string;
  entryUrl?: string;
  launch: { mode: 'link' | 'embedded' };
  auth: { oidcClientId: string; requiredPermission?: 'view-app' };
  icon?: string;
  healthUrl?: string;
  frontchannelLogoutUrl?: string;
  /**
   * Optional. The data the app hands to the DS data warehouse: where the
   * warehouse reads it, and the contract that says what it holds.
   */
  records?: { snapshotsUrl: string; contract: string };
}

export const MANIFEST_SCHEMA_URL =
  'https://github.com/Open-Earth-Foundation/ds-app-shell/schemas/app-manifest/v0/ds-app.schema.json';

/**
 * Builds the manifest an app serves at /.well-known/ds-app.json, filling in
 * the addresses from the app's public URL so they follow the environment.
 */
export function defineDsApp(
  appUrl: string,
  manifest: Omit<DsAppManifest, 'manifestVersion' | 'entryUrl' | 'healthUrl' | 'frontchannelLogoutUrl' | 'records' | '$schema'> & {
    entryPath?: string;
    healthPath?: string;
    frontchannelLogoutPath?: string | null;
    /** The app's records endpoint and contract, if it hands data to the warehouse. */
    recordsPath?: { path: string; contract: string } | null;
  },
): DsAppManifest {
  const base = appUrl.replace(/\/+$/, '');
  const {
    entryPath = '/',
    healthPath = '/api/health',
    frontchannelLogoutPath = '/auth/frontchannel-logout',
    recordsPath = null,
    ...rest
  } = manifest;
  return {
    $schema: MANIFEST_SCHEMA_URL,
    manifestVersion: '0',
    ...rest,
    entryUrl: `${base}${entryPath}`,
    healthUrl: `${base}${healthPath}`,
    ...(frontchannelLogoutPath ? { frontchannelLogoutUrl: `${base}${frontchannelLogoutPath}` } : {}),
    ...(recordsPath ? { records: { snapshotsUrl: `${base}${recordsPath.path}`, contract: recordsPath.contract } } : {}),
  };
}
