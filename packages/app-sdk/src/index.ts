/**
 * @open-earth-foundation/ds-app-sdk: a seed of the Digital Service App SDK
 * (CC-1186). Server side and framework-agnostic. See README.md.
 *
 *   ./next   Next.js route handlers, session helpers and proxy refresh
 *   ./react  the DS top bar (built on @open-earth-foundation/gds-react)
 */
export { createDsAuth, safeReturnTo } from './auth.js';
export type { DsAuth, DsCookie, DsCookieOptions, DsSession, DsUser, SignInResult } from './auth.js';
export { dsAuthConfigFromEnv, resolveConfig } from './config.js';
export type { DsAuthConfig } from './config.js';
export { defineDsApp, MANIFEST_SCHEMA_URL } from './manifest.js';
export type { DsAppManifest, DsStage } from './manifest.js';
export { DS_STAGES, fetchDsCatalogue } from './catalogue.js';
export type { DsCatalogueApp } from './catalogue.js';
export { DS_THEME_COOKIE, dsThemeScript } from './theme.js';
export type { DsTheme } from './theme.js';
export { fetchDsViewer } from './viewer.js';
export type { DsViewer } from './viewer.js';
