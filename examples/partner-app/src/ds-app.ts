import { defineDsApp, type DsAppManifest } from "@open-earth-foundation/ds-app-sdk";

/**
 * Who this app is in Digital Service. The App Shell reads it from
 * /.well-known/ds-app.json when an OEF admin registers the app.
 * scripts/new-app.mjs fills these in for a new app.
 */
export const APP = {
  id: "tree-tracker",
  name: "Tree planting tracker (example)",
  tagline: "An example partner app: the street trees a city plans and plants",
  stage: "Implement",
  workstream: "Partner apps",
  ownerSquad: "Example partner",
  icon: "flag",
  version: "0.1.0",
  /** What the one saved record is called on the page. */
  recordLabel: "Planting",
} as const satisfies Partial<DsAppManifest> & { recordLabel: string };

export function manifest(): DsAppManifest {
  const { recordLabel: _recordLabel, ...app } = APP;
  return defineDsApp(process.env.DS_APP_URL ?? "http://localhost:3103", {
    ...app,
    status: "live",
    launch: { mode: "link" },
    auth: { oidcClientId: process.env.DS_OIDC_CLIENT_ID ?? APP.id, requiredPermission: "view-app" },
  });
}
