// Every field of ds-app.json v0, for the annotated manifest and the field table
// on /developers. Source: schemas/app-manifest/v0/ds-app.schema.json, and
// defineDsApp in packages/app-sdk/src/manifest.ts for what the SDK fills in.
// Keep it in step with the schema.

export type Required = "yes" | "when-live" | "no";

export interface ManifestField {
  /** Path in the manifest, e.g. "auth.oidcClientId". */
  path: string;
  required: Required;
  /** Who writes it when the app uses defineDsApp: the team, or the SDK (from the app's address). */
  writer: "you" | "sdk";
  /** For the SDK's fields: how defineDsApp writes it. */
  how?: string;
  /** Allowed values, in plain words. */
  allowed: string;
  meaning: string;
  /** Proposed with ADR 0002, not decided. */
  proposed?: boolean;
}

export const FIELDS: ManifestField[] = [
  {
    path: "manifestVersion",
    required: "yes",
    writer: "sdk",
    how: "defineDsApp writes it.",
    allowed: '"0"',
    meaning: "The schema’s major version. A change that would refuse existing manifests gets a new version.",
  },
  {
    path: "id",
    required: "yes",
    writer: "you",
    allowed: "2 to 40 characters: lower-case letters, digits and dashes, starting with a letter.",
    meaning:
      "The app’s stable id. Use the id from the data architecture when your app has one: ghgi, crva, cap or report. It must be unique in the registry.",
  },
  {
    path: "name",
    required: "yes",
    writer: "you",
    allowed: "1 to 40 characters.",
    meaning: "The name people see on the home, in the apps menu and in the top bar.",
  },
  {
    path: "tagline",
    required: "yes",
    writer: "you",
    allowed: "1 to 120 characters.",
    meaning: "One line on what the app is for, written by your team. The home shows it under the name.",
  },
  {
    path: "icon",
    required: "no",
    writer: "you",
    allowed: "A name from the shared set: activity, shield, list, target, flag, coins, eye, clipboard, book, grid, file.",
    meaning:
      "The icon on the app’s tile. Without one, or with a name outside the set, the tile shows the app’s initials. The schema also accepts an https address of an SVG, but the tiles show initials for it today.",
  },
  {
    path: "stage",
    required: "yes",
    writer: "you",
    allowed: "Plan, Implement, Monitor, Report, Across the journey or Other.",
    meaning:
      "Where the home lists the app, by step of the city’s journey. It is your proposal: the step is chosen when the app goes on the home, by the Digital Service Tech Team, or by you once you are an approved developer.",
  },
  {
    path: "workstream",
    required: "yes",
    writer: "you",
    allowed: "1 to 60 characters.",
    meaning: "The programme workstream that owns the app.",
  },
  {
    path: "ownerSquad",
    required: "yes",
    writer: "you",
    allowed: "1 to 60 characters.",
    meaning: "The squad to contact about the app.",
  },
  {
    path: "status",
    required: "yes",
    writer: "you",
    allowed: "live or in-design.",
    meaning:
      "live: the app opens from the home. in-design: the home lists it, but it doesn’t open. The Digital Service Tech Team can change it in the registry.",
  },
  {
    path: "version",
    required: "yes",
    writer: "you",
    allowed: "A semantic version, such as 0.1.0 or 1.2.0-beta.1.",
    meaning: "Your app’s own release version.",
  },
  {
    path: "entryUrl",
    required: "when-live",
    writer: "sdk",
    how: "defineDsApp writes it from your app’s address (DS_APP_URL) and entryPath, / by default.",
    allowed: "An http:// or https:// address.",
    meaning: "Where the home sends people to open the app. Required when status is live.",
  },
  {
    path: "launch",
    required: "yes",
    writer: "you",
    allowed: "An object with mode. No other fields.",
    meaning: "How the home opens the app.",
  },
  {
    path: "launch.mode",
    required: "yes",
    writer: "you",
    allowed: "link or embedded.",
    meaning:
      "link: the home links to entryUrl, and the app draws the Digital Service top bar. embedded is reserved for later and isn’t served today.",
  },
  {
    path: "auth",
    required: "yes",
    writer: "you",
    allowed: "An object with oidcClientId and, if you like, requiredPermission. No other fields.",
    meaning: "How the app signs people in.",
  },
  {
    path: "auth.oidcClientId",
    required: "yes",
    writer: "you",
    allowed: "1 to 64 characters.",
    meaning:
      "Your app’s OAuth client at the identity service. Every app is its own client, registered by the Digital Service Tech Team.",
  },
  {
    path: "auth.requiredPermission",
    required: "no",
    writer: "you",
    allowed: "view-app (the default).",
    meaning:
      "The permission a person needs to open the app. Declared now, not checked yet: roles and permissions come later. Today every signed-in person can open every live app.",
  },
  {
    path: "healthUrl",
    required: "no",
    writer: "sdk",
    how: "defineDsApp writes it from your app’s address and healthPath, /api/health by default.",
    allowed: "An http:// or https:// address.",
    meaning: "Answers 200 when your app is up. The SDK’s healthRoute answers {\"status\":\"ok\"}, or 503 when a check fails.",
  },
  {
    path: "frontchannelLogoutUrl",
    required: "no",
    writer: "sdk",
    how: "defineDsApp writes it from your app’s address and frontchannelLogoutPath, /auth/frontchannel-logout by default.",
    allowed: "An http:// or https:// address.",
    meaning:
      "When someone signs out of Digital Service, the shell loads this address in a hidden frame, so your app ends its own session too.",
  },
  {
    path: "records",
    required: "no",
    writer: "sdk",
    how: "defineDsApp writes it when you pass recordsPath.",
    allowed: "An object with snapshotsUrl and contract, both required. No other fields.",
    meaning: "The data your app hands to the data warehouse. Leave it out if no other app needs your data.",
    proposed: true,
  },
  {
    path: "records.snapshotsUrl",
    required: "yes",
    writer: "sdk",
    how: "defineDsApp writes it from your app’s address and recordsPath.path.",
    allowed: "An http:// or https:// address on your app’s own address.",
    meaning: "Where the warehouse reads your snapshots. The SDK writes it from recordsPath.",
    proposed: true,
  },
  {
    path: "records.contract",
    required: "yes",
    writer: "you",
    allowed: "2 to 80 characters: lower-case letters, digits and dashes. <provider>-to-<consumer>.",
    meaning: "The contract your snapshots follow, by its file name without .yaml.",
    proposed: true,
  },
  {
    path: "$schema",
    required: "no",
    writer: "sdk",
    how: "defineDsApp adds it.",
    allowed: "A string.",
    meaning: "The schema’s address, for editors. defineDsApp adds it.",
  },
  {
    path: "x-…",
    required: "no",
    writer: "you",
    allowed: "Any field whose name starts with x-.",
    meaning: "Your own extra fields. The shell ignores them. Any other unknown field is refused.",
  },
];

export const FIELD_BY_PATH = new Map(FIELDS.map((field) => [field.path, field]));

export const REQUIRED_LABEL: Record<Required, string> = {
  yes: "Required",
  "when-live": "Required when live",
  no: "Optional",
};

/** The example manifest, for the app made in Quick start (port 3104), with every field filled in. */
export const APP_URL = "http://localhost:3104";

export type ManifestLine =
  | { kind: "brace"; text: "{" | "}" }
  /** A field with a string value. `inline` renders `"launch": { "mode": "link" }` on one line. */
  | { kind: "leaf"; path: string; key: string; value: string; depth: number; comma: boolean; inline?: string }
  | { kind: "open"; path: string; key: string; depth: number }
  | { kind: "close"; path: string; depth: number; comma: boolean };

export const MANIFEST_LINES: ManifestLine[] = [
  { kind: "brace", text: "{" },
  { kind: "leaf", path: "manifestVersion", key: "manifestVersion", value: "0", depth: 1, comma: true },
  { kind: "leaf", path: "id", key: "id", value: "my-app", depth: 1, comma: true },
  { kind: "leaf", path: "name", key: "name", value: "My app", depth: 1, comma: true },
  { kind: "leaf", path: "tagline", key: "tagline", value: "What it helps a city do", depth: 1, comma: true },
  { kind: "leaf", path: "icon", key: "icon", value: "flag", depth: 1, comma: true },
  { kind: "leaf", path: "stage", key: "stage", value: "Implement", depth: 1, comma: true },
  { kind: "leaf", path: "workstream", key: "workstream", value: "My workstream", depth: 1, comma: true },
  { kind: "leaf", path: "ownerSquad", key: "ownerSquad", value: "My squad", depth: 1, comma: true },
  { kind: "leaf", path: "status", key: "status", value: "live", depth: 1, comma: true },
  { kind: "leaf", path: "version", key: "version", value: "0.1.0", depth: 1, comma: true },
  { kind: "leaf", path: "entryUrl", key: "entryUrl", value: `${APP_URL}/`, depth: 1, comma: true },
  { kind: "leaf", path: "launch.mode", key: "mode", value: "link", depth: 1, comma: true, inline: "launch" },
  { kind: "open", path: "auth", key: "auth", depth: 1 },
  { kind: "leaf", path: "auth.oidcClientId", key: "oidcClientId", value: "my-app", depth: 2, comma: true },
  { kind: "leaf", path: "auth.requiredPermission", key: "requiredPermission", value: "view-app", depth: 2, comma: false },
  { kind: "close", path: "auth", depth: 1, comma: true },
  { kind: "leaf", path: "healthUrl", key: "healthUrl", value: `${APP_URL}/api/health`, depth: 1, comma: true },
  {
    kind: "leaf",
    path: "frontchannelLogoutUrl",
    key: "frontchannelLogoutUrl",
    value: `${APP_URL}/auth/frontchannel-logout`,
    depth: 1,
    comma: true,
  },
  { kind: "open", path: "records", key: "records", depth: 1 },
  {
    kind: "leaf",
    path: "records.snapshotsUrl",
    key: "snapshotsUrl",
    value: `${APP_URL}/api/records/snapshots`,
    depth: 2,
    comma: true,
  },
  { kind: "leaf", path: "records.contract", key: "contract", value: "my-app-to-warehouse", depth: 2, comma: false },
  { kind: "close", path: "records", depth: 1, comma: false },
  { kind: "brace", text: "}" },
];

/** The manifest above as JSON text, for the Copy button. */
export const MANIFEST_JSON = JSON.stringify(
  {
    manifestVersion: "0",
    id: "my-app",
    name: "My app",
    tagline: "What it helps a city do",
    icon: "flag",
    stage: "Implement",
    workstream: "My workstream",
    ownerSquad: "My squad",
    status: "live",
    version: "0.1.0",
    entryUrl: `${APP_URL}/`,
    launch: { mode: "link" },
    auth: { oidcClientId: "my-app", requiredPermission: "view-app" },
    healthUrl: `${APP_URL}/api/health`,
    frontchannelLogoutUrl: `${APP_URL}/auth/frontchannel-logout`,
    records: { snapshotsUrl: `${APP_URL}/api/records/snapshots`, contract: "my-app-to-warehouse" },
  },
  null,
  2,
);
