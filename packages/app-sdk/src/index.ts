/**
 * @open-earth-foundation/ds-app-sdk: a seed of the Digital Service App SDK
 * (CC-1186). Server side and framework-agnostic. See README.md.
 *
 *   ./next   Next.js route handlers, session helpers and proxy refresh
 *   ./react  the DS top bar (built on @open-earth-foundation/gds-react)
 */
export { createDsAuth, safeReturnTo } from './auth.ts';
export type { DsAuth, DsCookie, DsCookieOptions, DsSession, DsUser, SignInResult } from './auth.ts';
export { dsAuthConfigFromEnv, resolveConfig } from './config.ts';
export type { DsAuthConfig } from './config.ts';
export { defineDsApp, MANIFEST_SCHEMA_URL } from './manifest.ts';
export type { DsAppManifest, DsStage } from './manifest.ts';
export { DS_STAGES, fetchDsCatalogue } from './catalogue.ts';
export type { DsCatalogueApp } from './catalogue.ts';
export { fetchDsViewer } from './viewer.ts';
export type { DsViewer } from './viewer.ts';
