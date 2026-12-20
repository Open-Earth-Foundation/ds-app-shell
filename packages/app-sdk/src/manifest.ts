/**
 * ds-app.json v0: what an app tells the App Shell about itself. The contract
 * is the JSON Schema in ds-app-shell (schemas/app-manifest/v0/); this type
 * follows it.
 */
export type DsStage = 'Plan' | 'Implement' | 'Monitor' | 'Report' | 'Across the journey';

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
}

export const MANIFEST_SCHEMA_URL =
  'https://github.com/Open-Earth-Foundation/ds-app-shell/schemas/app-manifest/v0/ds-app.schema.json';

/**
 * Builds the manifest an app serves at /.well-known/ds-app.json, filling in
 * the addresses from the app's public URL so they follow the environment.
 */
export function defineDsApp(
  appUrl: string,
  manifest: Omit<DsAppManifest, 'manifestVersion' | 'entryUrl' | 'healthUrl' | 'frontchannelLogoutUrl' | '$schema'> & {
    entryPath?: string;
    healthPath?: string;
    frontchannelLogoutPath?: string | null;
  },
): DsAppManifest {
  const base = appUrl.replace(/\/+$/, '');
  const { entryPath = '/', healthPath = '/api/health', frontchannelLogoutPath = '/auth/frontchannel-logout', ...rest } =
    manifest;
  return {
    $schema: MANIFEST_SCHEMA_URL,
    manifestVersion: '0',
    ...rest,
    entryUrl: `${base}${entryPath}`,
    healthUrl: `${base}${healthPath}`,
    ...(frontchannelLogoutPath ? { frontchannelLogoutUrl: `${base}${frontchannelLogoutPath}` } : {}),
  };
}
