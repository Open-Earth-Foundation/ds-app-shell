# Changelog

## Unreleased: App Shell v0 (branch `pablo/app-shell-v0`, 20 to 22 December 2026)

Runs locally with `./scripts/dev.sh`. Nothing here is deployed.

### Added

- **App Registry** in the API: apps stored in Postgres from their `ds-app.json` manifests. `GET /apps`, `GET /apps/:id` (public), `GET /me`, and for OEF admins `POST /apps` by manifest address (with the step the admin chooses), `PATCH /apps/:id` (status, step), `DELETE /apps/:id`. Seeded with the nine Prototype Lab apps, all in design, and the Dummy app.
- **ds-app.json v0**, the app manifest, as a JSON Schema in `schemas/app-manifest/v0/`. Steps of the journey include **Other**; optional `records` says where the warehouse reads the app's data.
- **Shell UI**: the landing page (Prototype Lab landing v1), Sign in with DS, the home by journey and the apps menu (Prototype Lab frame v2), sign-out everywhere, and the Apps page for OEF admins (register an app under the step they choose, move it to another step, mark it live or in design, remove it).
- **App SDK seed** (`packages/app-sdk`, for CC-1186): OIDC with PKCE, silent sign-in, refresh, sign-out through the shell, the DS top bar on GDS.
- **Example apps**: a template; the **Dummy app**, a showcase of GDS with Riverton's example data from the Prototype Lab (Overview with key figures and GDS charts, Inventory with Draft and Ready to Report, Sources, Settings; data to the warehouse); **Dummy app 2** to register live. `scripts/new-app.mjs` makes a new one.
- **The data warehouse slice** (CC-1427, ADR 0002): a contract in `ds-data-architecture`'s format, a snapshot outbox in the Dummy app, a local stand-in for core-records (`services/records`) that loads a local warehouse (raw, staging, marts) and serves the marts with row-level security, and **From the data warehouse** on the home.
- **GDS 1.0.0**, from GitHub Packages, in the shell, the App SDK and every example app. `DsFrame` in the SDK is the page of GDS 1.0: the tool ground, the top bar, the pane and the footer. Buttons follow 1.0's rule: black **Primary** for the main next step, yellow **Action** only when the person must act (**Stop viewing**). Light only, as GDS 1.0 has no dark mode. Two contrast points from GDS's `figma-parity.md` are fixed on the blue ground (the Sign in text and the app lockup's tagline).
- **For app teams**: **Be part of Digital Service** on the landing page, and `/developers`, a guide in the style of API documentation: side navigation, the sign-in flow, an annotated manifest that fills itself in, the App Registry API and the warehouse endpoints with request and response examples, and a checklist.
- **GDS charts** (`gds-charts`, Highcharts) in the Dummy app.
- **ADR 0003** (Proposed): an address for each app under the Digital Service domain, chosen at registration.
- **Local setup**: `scripts/dev.sh` installs GDS from GitHub Packages (a token with `read:packages`), starts databases, the identity service from `core-identity-service` develop with its clients and test users, the shell and the apps.
- **View as someone**: an OEF admin sees Digital Service as another person, read only, for 30 minutes, each view recorded. The People page (`/admin/people`), a banner with **Stop viewing** on every page, `POST`/`DELETE /me/view-as` and `GET /people` in the API, `getViewer()` in the SDK. Apps show that person's data and refuse to save; the API refuses App Registry changes while viewing.
- **Demo data**: `scripts/lib/demo-data.sh` adds both test users to the people list and gives the city user two Ready to Report inventories, loaded into the warehouse; `reset-demo` runs it.
- **Docs**: ADR 0001 (Proposed), the demo script (as the OEF admin from start to finish), proposals for the identity service, with a mockup of sign-in pages in the Digital Service look (`docs/mockups/`).
- **Sign-in pages proposal as code**, on the `core-identity-service` branch `pablo/ds-sign-in`: GDS 1.0's frame on the Digital Service's blue, the asking app's logo and name in the bar, "Secured by OpenEarth Identity" with the OpenEarth logo under the form, the code only for accounts with an authenticator. `IDENTITY_BUILD_CONTEXT` in `.env` runs it locally. The Digital Service icon (the GCoM mark on the blue) is at `/brand/digital-service.svg`, and each local client has a `logoUri`, set by the seed when the identity service has the column.
- **App admin in OpenEarth Identity**, on the same branch: `/admin/apps/` to register an app, change its name, logo and redirect URIs, make a new secret (shown once) and delete it, with a preview of its sign-in page. The shell's own app (`ds-shell`) is protected: it can't be deleted or given a new secret. Proposal 5 in `docs/identity-proposals-for-cephas.md`.
- **Developers register their own apps** (with the identity branch `pablo/ds-sign-in`): **Your apps** (`/developers/apps`) registers an app's sign-in, in testing (only its developer can sign in), shows the secret once, makes a new one and deletes the app; **Ask to put it on the home** reads the manifest, which must name the developer's client ID. The Tech Team reviews at the top of **Manage apps**: approve (the app goes on the home, everyone may sign in, the developer is approved), decline with a reason, and take down what an approved developer published. API: `/developer/apps…` and `/developer/requests…`, with the `publish_request` table. A demo developer and an example partner app (`examples/partner-app`, port 3103) in `dev.sh`, reset by `reset-demo`.
- **Docker**: `scripts/docker-build.sh` builds the UI and API images with Milan's Dockerfiles. The UI image takes the App SDK as a named build context and installs GDS with the GitHub token as a build secret (never a build argument, which stays in the image), with `output: "standalone"`.
- **CI** (`.github/workflows`): the UI job builds and tests the App SDK before the UI, so `ds-app-sdk/next` resolves; the GHCR push has `packages: write`; `e2e.yml` runs the Playwright tests on the whole demo started with `dev.sh`.
- **ADR 0004** (Proposed): five ways in for an app that already exists, from a link on the home to a full move, and **Already have an app?** on `/developers`.
- **Tests**: manifest validation and fetching, the registry and "view as" API end to end, the SDK, the warehouse's contract mapping, and in Playwright the demo script step by step, developers' own apps and a smoke test (`e2e/`). Screenshots in `docs/screenshots/`.

### Changed

- In an app, the lockup goes to the app's own start page; the way to the Digital Service home is **Back to your home** in the apps menu.
- Inventory and Risk assessment are back in design, like the other seven: no real app exists yet. The earlier demo apps (`examples/ghgi-demo`, `examples/crva-demo`) are removed.
- The landing page shows the five steps of the journey in one row; Other (example apps) is on the signed-in home only. The home shows **From the data warehouse** only when there is something in it.
- The shell's "Signing you out" page has the Digital Service header and look.
- `scripts/lib/ensure-env.sh` adds missing keys to an existing `.env`; `dev.sh` removes containers of databases the compose file no longer has.
- `api/`: added `dev`, `db:migrate`, `db:seed` and `schema:sync` scripts (the README's `npm run dev` had no script), `@Public()` on `GET /` so the existing e2e test still passes, and env for the e2e tests.
- `ui/`: replaced the create-next-app page with the shell; `.npmrc` copies the local SDK package (`install-links`).
- Relative imports in the API and the App SDK name the `.ts` file (`./foo.ts`, not `./foo.js`); `rewriteRelativeImportExtensions` writes `.js` in the build, so `dist/` runs on Node as before.
- The demo admin is **Noor Haddad** (`admin@example.org`), of the Digital Service Tech Team, so the home says "Welcome, Noor". An existing local admin keeps its name: set it in OpenEarth Identity, or start from a fresh identity database.
- In production the API refuses an empty `OIDC_ALLOWED_CLIENTS` as well as an empty `APP_MANIFEST_ALLOWED_ORIGINS`. Manage apps takes a developer's app off the home with **Take down** (back to testing), not **Remove**. A view left open by someone who is no longer an admin ends instead of blocking them. The warehouse reads every page an app sends, whatever its page size.
- `ui/package-lock.json` is in step with `package.json` again (it lacked the App SDK, so `npm ci` stopped). The API image installs with `npm ci` and leaves `.env` out. The SDK's `getSession` reads cookies before its settings, so `next build` needs no `DS_*` variables.
