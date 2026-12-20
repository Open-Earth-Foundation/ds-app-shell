import { defineDsApp, type DsAppManifest } from "@open-earth-foundation/ds-app-sdk";
import { CONTRACT } from "@/lib/contract";

/**
 * Who this app is in Digital Service. The App Shell reads it from
 * /.well-known/ds-app.json when an OEF admin registers the app.
 */
export const APP = {
  id: "dummy",
  name: "Dummy app",
  tagline: "An example app with example data, to show how apps work in Digital Service",
  stage: "Other",
  workstream: "App Shell",
  ownerSquad: "App Shell",
  icon: "grid",
  version: "0.1.0",
} as const satisfies Partial<DsAppManifest>;

export function manifest(): DsAppManifest {
  return defineDsApp(process.env.DS_APP_URL ?? "http://localhost:3101", {
    ...APP,
    status: "live",
    launch: { mode: "link" },
    auth: { oidcClientId: process.env.DS_OIDC_CLIENT_ID ?? "dummy-app", requiredPermission: "view-app" },
    // The data warehouse reads Ready to Report inventories here, as the contract says.
    recordsPath: { path: "/api/records/snapshots", contract: CONTRACT },
  });
}
