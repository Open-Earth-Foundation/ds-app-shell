// The code and payloads on /developers. Each comes from the repository or from
// the running demo (curl), trimmed where it says so:
// - the template command and its output: scripts/new-app.mjs, README.md
// - SDK code: packages/app-sdk/README.md, examples/app-template
// - discovery: GET http://localhost:4000/.well-known/openid-configuration
// - registry: api/src/registry (GET /apps/dummy as served)
// - warehouse: examples/dummy-app, services/records (GET /api/records/snapshots as served)

export const NEW_APP = `node scripts/new-app.mjs examples/my-app --id my-app --name "My app" \\
  --tagline "What it helps a city do" --stage Implement --workstream "My workstream" \\
  --squad "My squad" --icon flag --port 3104 --client my-app`;

export const HERO_TERMINAL = `$ node scripts/new-app.mjs examples/my-app \\
    --id my-app --name "My app" \\
    --tagline "What it helps a city do" \\
    --stage Implement --port 3104
Made examples/my-app (app my-app, client my-app, port 3104).
$ cd examples/my-app && npm install && npm run dev
$ curl http://localhost:3104/api/health
{"status":"ok"}`;

export const HERO_TERMINAL_COPY = `node scripts/new-app.mjs examples/my-app \\
  --id my-app --name "My app" \\
  --tagline "What it helps a city do" \\
  --stage Implement --port 3104`;

export const ENV_LOCAL = `PORT=3104
# Sign in with Digital Service
DS_OIDC_ISSUER=http://localhost:4000
DS_OIDC_CLIENT_ID=my-app
# From the Digital Service Tech Team, through 1Password
DS_OIDC_CLIENT_SECRET=
DS_APP_URL=http://localhost:3104
# Unique per app: on localhost, every app shares one cookie jar
DS_COOKIE_PREFIX=my_app
# 32 or more random characters: openssl rand -base64 32
DS_SESSION_SECRET=
# The shell: the way home, sign-out, and the apps menu
DS_SHELL_URL=http://localhost:3000
DS_SHELL_API_URL=http://localhost:3001
# Your app's own database
DATABASE_URL=postgres://my_app:my_app@localhost:5432/my_app`;

export const RUN_AND_CHECK = `cd examples/my-app
cp env.example .env.local    # then fill in the two secrets
npm install
npm run dev
curl http://localhost:3104/.well-known/ds-app.json   # the manifest
curl http://localhost:3104/api/health                # {"status":"ok"}`;

export const SDK_WIRING = `// src/lib/ds.ts
import { createDsNext } from "@open-earth-foundation/ds-app-sdk/next";
export const ds = createDsNext({ shellUrl: process.env.DS_SHELL_URL });

// src/app/auth/[action]/route.ts: login, callback, logout, frontchannel-logout
import { ds } from "@/lib/ds";
export const GET = ds.routeHandler;
export const POST = ds.routeHandler;

// src/proxy.ts: refreshes the token, and signs in silently on a first visit
import type { NextRequest } from "next/server";
import { ds } from "@/lib/ds";
export default function proxy(request: NextRequest) {
  return ds.proxy(request);
}

// Any server component
const session = await ds.getSession(); // { user: { sub, email, name }, accessToken, ... } or null`;

export const DISCOVERY_REQUEST = `curl http://localhost:4000/.well-known/openid-configuration`;

export const DISCOVERY_RESPONSE = `{
  "issuer": "http://localhost:4000",
  "authorization_endpoint": "http://localhost:4000/oauth/authorize/",
  "token_endpoint": "http://localhost:4000/oauth/token/",
  "userinfo_endpoint": "http://localhost:4000/oauth/userinfo/",
  "end_session_endpoint": "http://localhost:4000/oauth/end-session/",
  "jwks_uri": "http://localhost:4000/.well-known/jwks.json/",
  "scopes_supported": ["openid", "read", "write"],
  "response_types_supported": ["code"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "code_challenge_methods_supported": ["S256"],
  "token_endpoint_auth_methods_supported": ["none", "client_secret_basic"],
  "id_token_signing_alg_values_supported": ["RS256"],
  "claims_supported": ["sub", "iss", "aud", "exp", "iat", "nonce", "amr", "email", "name", "org_ids"]
}`;

export const AUTHORIZE_REQUEST = `GET http://localhost:4000/oauth/authorize/
  ?response_type=code
  &client_id=my-app
  &redirect_uri=http://localhost:3104/auth/callback
  &scope=openid read
  &code_challenge=<BASE64URL(SHA-256(code_verifier))>
  &code_challenge_method=S256
  &state=<random>
  &nonce=<random>
  &prompt=none`;

export const AUTHORIZE_CALLBACK = `GET http://localhost:3104/auth/callback?code=<code>&state=<state>

GET http://localhost:3104/auth/callback?error=login_required&state=<state>`;

export const TOKEN_REQUEST = `curl -X POST http://localhost:4000/oauth/token/ \\
  -u "my-app:$DS_OIDC_CLIENT_SECRET" \\
  -d grant_type=authorization_code \\
  -d code=<code> \\
  -d redirect_uri=http://localhost:3104/auth/callback \\
  -d code_verifier=<code_verifier>`;

export const TOKEN_RESPONSE = `{
  "access_token": "<JWT, typ at+jwt>",
  "token_type": "Bearer",
  "expires_in": 900,
  "scope": "openid read",
  "refresh_token": "<refresh token>",
  "id_token": "<JWT with sub, email, name>"
}`;

export const MANIFEST_TS = `// src/ds-app.ts
import { defineDsApp, type DsAppManifest } from "@open-earth-foundation/ds-app-sdk";

export const APP = {
  id: "my-app",
  name: "My app",
  tagline: "What it helps a city do",
  stage: "Implement",
  workstream: "My workstream",
  ownerSquad: "My squad",
  icon: "flag",
  version: "0.1.0",
} as const satisfies Partial<DsAppManifest>;

export function manifest(): DsAppManifest {
  return defineDsApp(process.env.DS_APP_URL ?? "http://localhost:3104", {
    ...APP,
    status: "live",
    launch: { mode: "link" },
    auth: { oidcClientId: process.env.DS_OIDC_CLIENT_ID ?? APP.id, requiredPermission: "view-app" },
  });
}

// src/app/.well-known/ds-app.json/route.ts
import { manifestRoute } from "@open-earth-foundation/ds-app-sdk/next";
import { manifest } from "@/ds-app";
export const dynamic = "force-dynamic";
export const GET = manifestRoute(manifest);`;

export const LAYOUT_TSX = `// src/app/layout.tsx
import { fetchDsCatalogue } from "@open-earth-foundation/ds-app-sdk";
import { DsFrame } from "@open-earth-foundation/ds-app-sdk/react";
import "@open-earth-foundation/gds-tokens/css";
import "@open-earth-foundation/gds-tokens/fonts.css";
import "@open-earth-foundation/gds-react/styles.css";
import "@open-earth-foundation/ds-app-sdk/top-bar.css";
import { APP } from "@/ds-app";
import { ds, shellUrl } from "@/lib/ds";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [viewer, apps] = await Promise.all([ds.getViewer(), fetchDsCatalogue(process.env.DS_SHELL_API_URL)]);
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        {/* The ground, the top bar, the content pane (<main id="main">) and the footer */}
        <DsFrame
          current={{ id: APP.id, name: APP.name, icon: APP.icon }}
          homeUrl={\`\${shellUrl}/home\`}
          apps={apps}
          user={viewer ? { name: viewer.user.name, email: viewer.user.email } : null}
          actor={viewer?.actor}
          stopViewingUrl={ds.stopViewingUrl}
        >
          {children}
        </DsFrame>
      </body>
    </html>
  );
}`;

export const OWN_TABLE = `-- migrations/001_create_record.sql (from the template)
-- One record per person, keyed by the Digital Service user id
-- (the OIDC sub, the same in every app).
CREATE TABLE IF NOT EXISTS record (
  owner_sub   text PRIMARY KEY,
  owner_email text,
  value       text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);`;

export const VIEWER_TS = `const viewer = await ds.getViewer();
// null when signed out, otherwise:
// {
//   user,        whose data to show: the signed-in person, or the person being viewed
//   actor,       the admin who is viewing, or null
//   readOnly,    true while viewing: show, never save
//   viewEndsAt   when the view ends by itself, or null
// }

// src/app/actions.ts (from the template)
"use server";
export async function save(formData: FormData): Promise<void> {
  const viewer = await ds.getViewer();
  // Signed out, or an admin viewing as someone (read only): save nothing.
  if (!viewer || viewer.readOnly) return;
  const value = String(formData.get("value") ?? "").trim().slice(0, 500);
  await saveRecord(viewer.user.sub, viewer.user.email, value);
  revalidatePath("/");
}`;

export const CONTRACT_YAML = `# contracts/dummy-to-warehouse.yaml (trimmed)
provider: dummy
consumer: warehouse
status: draft
notes: >-
  Each query reads one inventory, :inventory_id, as it stood when it was made Ready to Report.
  Amounts are t CO2e.

values:

- id: INV-YEAR
  description: The year the inventory covers.
  rule: The inventory's year.
  query: |
    SELECT i.year
    FROM inventory i
    WHERE i.id = :inventory_id

- id: INV-TOTAL
  description: Total emissions.
  rule: The sum of every sector.
  query: |
    SELECT SUM(s.emissions)
    FROM inventory_sector s
    WHERE s.inventory_id = :inventory_id`;

export const OUTBOX_SQL = `-- migrations/001_inventory.sql in the Dummy app (trimmed)
-- Written in the same transaction that makes an inventory Ready to Report
-- (an outbox): none is lost if the warehouse is down.
CREATE TABLE IF NOT EXISTS snapshot (
  seq          bigserial PRIMARY KEY,
  id           uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL UNIQUE REFERENCES inventory (id) ON DELETE CASCADE,
  owner_sub    text NOT NULL,
  contract     text NOT NULL,
  payload      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  sent_at      timestamptz
);`;

export const RECORDS_PATH_TS = `// src/ds-app.ts: add recordsPath to defineDsApp
recordsPath: { path: "/api/records/snapshots", contract: "my-app-to-warehouse" },

// what the manifest then says:
// "records": {
//   "snapshotsUrl": "http://localhost:3104/api/records/snapshots",
//   "contract": "my-app-to-warehouse"
// }`;

export const SNAPSHOTS_REQUEST = `curl "http://localhost:3101/api/records/snapshots?after=41" \\
  -H "Authorization: Bearer $DS_RECORDS_KEY"`;

export const SNAPSHOTS_RESPONSE = `{
  "data": [
    {
      "seq": 42,
      "id": "955b5022-1e3a-4a61-8498-e44c377ce402",
      "inventoryId": "4e9be8da-6cd5-4509-b7c0-dc929805d747",
      "ownerSub": "cb1e8462-d624-4444-b878-df5a6207ebdb",
      "contract": "dummy-to-warehouse",
      "madeReadyAt": "2026-12-20T21:12:12.569Z",
      "values": {
        "INV-YEAR": 2026,
        "INV-CITY": "Riverton",
        "INV-TOTAL": 1477300,
        "INV-STA": 811700,
        "INV-TRA": 466300,
        "INV-WAS": 199300
      }
    }
  ],
  "next": 42
}`;

export const SNAPSHOTS_401 = `{ "message": "This is for the Digital Service data warehouse." }`;

export const LOADS_REQUEST = `curl -X POST http://localhost:3200/loads \\
  -H "Authorization: Bearer $DS_RECORDS_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "app": "dummy" }'`;

export const LOADS_RESPONSE = `{ "data": { "app": "dummy", "loaded": 1 } }`;

export const INVENTORIES_REQUEST = `curl http://localhost:3200/me/inventories \\
  -H "Authorization: Bearer $ACCESS_TOKEN"`;

export const INVENTORIES_RESPONSE = `{
  "data": [
    {
      "app": "dummy",
      "inventoryId": "4e9be8da-6cd5-4509-b7c0-dc929805d747",
      "city": "Riverton",
      "year": 2026,
      "total": 1477300,
      "previousTotal": 1514400,
      "madeReadyAt": "2026-12-20T21:12:12.569Z"
    }
  ]
}`;

/** The Dummy app as GET /apps/dummy serves it. */
const DUMMY_APP = `{
    "id": "dummy",
    "name": "Dummy app",
    "tagline": "An example app with example data, to show how apps work in Digital Service",
    "stage": "Other",
    "workstream": "App Shell",
    "ownerSquad": "App Shell",
    "status": "live",
    "version": "0.1.0",
    "entryUrl": "http://localhost:3101/",
    "launchMode": "link",
    "oidcClientId": "dummy-app",
    "requiredPermission": "view-app",
    "icon": "grid",
    "healthUrl": "http://localhost:3101/api/health",
    "frontchannelLogoutUrl": "http://localhost:3101/auth/frontchannel-logout",
    "records": {
      "snapshotsUrl": "http://localhost:3101/api/records/snapshots",
      "contract": "dummy-to-warehouse"
    },
    "manifestUrl": "http://localhost:3101/.well-known/ds-app.json",
    "source": "seed",
    "sortOrder": 10,
    "installedAt": "2026-12-20T19:15:30.399Z",
    "updatedAt": "2026-12-20T21:12:11.901Z"
  }`;

export const LIST_REQUEST = `curl http://localhost:3001/apps`;
export const LIST_RESPONSE = `{
  "data": [
    ${DUMMY_APP.replaceAll("\n", "\n  ")}
  ]
}`;

export const GET_REQUEST = `curl http://localhost:3001/apps/dummy`;
export const GET_RESPONSE = `{
  "data": ${DUMMY_APP}
}`;
export const GET_404 = `{ "message": "No app with id \\"nope\\".", "error": "Not Found", "statusCode": 404 }`;

export const ME_REQUEST = `curl http://localhost:3001/me \\
  -H "Authorization: Bearer $ACCESS_TOKEN"`;
export const ME_RESPONSE = `{
  "data": {
    "sub": "4b0e6c8a-2f7d-4e1b-9a53-0c6d2e8f1a77",
    "email": "someone@example.org",
    "name": "Someone",
    "isAdmin": false,
    "devFake": false,
    "viewingAs": null,
    "app": { "clientId": "dummy-app", "ids": ["dummy"] }
  }
}`;
export const UNAUTHORIZED = `{ "message": "Unauthorized", "statusCode": 401, "errorCode": "missing_credentials" }`;

export const POST_REQUEST = `curl -X POST http://localhost:3001/apps \\
  -H "Authorization: Bearer $ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "manifestUrl": "http://localhost:3104/.well-known/ds-app.json", "stage": "Implement" }'`;
export const POST_RESPONSE = `{
  "data": {
    "id": "my-app",
    "name": "My app",
    "stage": "Implement",
    "status": "live",
    "entryUrl": "http://localhost:3104/",
    "oidcClientId": "my-app",
    "manifestUrl": "http://localhost:3104/.well-known/ds-app.json",
    "source": "manifest",
    "sortOrder": 11
  }
}`;
export const POST_422 = `{
  "message": "The manifest does not match ds-app.json v0.",
  "errors": [
    "/stage: must be one of \\"Plan\\", \\"Implement\\", \\"Monitor\\", \\"Report\\", \\"Across the journey\\", \\"Other\\""
  ]
}`;

export const PATCH_REQUEST = `curl -X PATCH http://localhost:3001/apps/my-app \\
  -H "Authorization: Bearer $ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "status": "in-design", "stage": "Monitor" }'`;
export const PATCH_RESPONSE = `{
  "data": {
    "id": "my-app",
    "name": "My app",
    "stage": "Monitor",
    "status": "in-design"
  }
}`;

export const DELETE_REQUEST = `curl -X DELETE http://localhost:3001/apps/my-app \\
  -H "Authorization: Bearer $ACCESS_TOKEN"`;
export const DELETE_RESPONSE = `HTTP/1.1 204 No Content`;

// Already have an app: linking an existing account to a Digital Service one (ADR 0004).
export const LINK_SQL = `-- Your users table, as it is, plus one column:
-- the Digital Service user id (the OIDC sub) that the account is linked to.
ALTER TABLE users ADD COLUMN ds_sub text UNIQUE;`;

export const LINK_TS = `// A sketch: users, signIn, askToLink and showSignIn are your app's own.

// After Sign in with Digital Service, once the ID token is checked.
export async function afterDigitalServiceSignIn({ sub, email }: Claims, session: Session) {
  // Linked already: sign them in. From now on, find people by sub, never by email.
  const linked = await users.findByDsSub(sub);
  if (linked) return signIn(session, linked);

  // Accounts with the same email: ask them to prove that one is theirs.
  // Never link on the email alone.
  const matches = email ? await users.findAllByEmail(email) : [];
  if (matches.length > 0) {
    session.pendingLink = { sub }; // on your server, never in a URL or a form
    return askToLink(matches); // their old password, once, or a link sent to that email
  }

  // No account yet: make one, linked from the start.
  return signIn(session, await users.create({ email, dsSub: sub }));
}

// Once they have proved that the account is theirs.
export async function afterProof(accountId: string, session: Session) {
  const pending = session.pendingLink;
  if (!pending) return showSignIn();
  delete session.pendingLink;
  await users.update(accountId, { dsSub: pending.sub });
  return signIn(session, await users.find(accountId));
}`;
