import { defineDsApp, type DsAppManifest } from "@open-earth-foundation/ds-app-sdk";

/**
 * Who this app is in Digital Service. The App Shell reads it from
 * /.well-known/ds-app.json when an OEF admin registers the app.
 * scripts/new-app.mjs fills these in for a new app.
 */
export const APP = {
  id: "dummy-2",
  name: "Dummy app 2",
  tagline: "A second example app, to show how an app joins Digital Service",
  stage: "Other",
  workstream: "App Shell",
  ownerSquad: "App Shell",
  icon: "file",
  version: "0.1.0",
  /** What the one saved record is called on the page. */
  recordLabel: "Note",
} as const satisfies Partial<DsAppManifest> & { recordLabel: string };

export function manifest(): DsAppManifest {
  const { recordLabel: _recordLabel, ...app } = APP;
  return defineDsApp(process.env.DS_APP_URL ?? "http://localhost:3102", {
    ...app,
    status: "live",
    launch: { mode: "link" },
    auth: { oidcClientId: process.env.DS_OIDC_CLIENT_ID ?? APP.id, requiredPermission: "view-app" },
  });
}
