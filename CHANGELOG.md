# Changelog

## Unreleased: App Shell v0 (branch `pablo/app-shell-v0`, 20 December 2026)

A proposal for review. Nothing here is deployed.

### Added

- **App Registry** in the API: apps stored in Postgres from their `ds-app.json` manifests. `GET /apps`, `GET /apps/:id` (public), `GET /me`, and for OEF admins `POST /apps` by manifest address (with the step the admin chooses), `PATCH /apps/:id` (status, step), `DELETE /apps/:id`. Seeded with the nine Prototype Lab apps, all in design, and the Dummy app.
- **ds-app.json v0**, the app manifest, as a JSON Schema in `schemas/app-manifest/v0/`. Steps of the journey include **Other**; optional `records` says where the warehouse reads the app's data.
- **Shell UI**: the landing page (Prototype Lab landing v1), Sign in with DS, the home by journey and the apps menu (Prototype Lab frame v2), sign-out everywhere, and the Apps page for OEF admins (register an app under the step they choose, move it to another step, mark it live or in design, remove it).
- **App SDK seed** (`packages/app-sdk`, for CC-1186): OIDC with PKCE, silent sign-in, refresh, sign-out through the shell, the DS top bar on GDS.
- **Example apps**: a template; the **Dummy app** (Riverton's example inventory from the Prototype Lab, Draft and Ready to Report, data to the warehouse); **Dummy app 2** to register live. `scripts/new-app.mjs` makes a new one.
- **The data warehouse slice** (CC-1427, ADR 0002): a contract in `ds-data-architecture`'s format, a snapshot outbox in the Dummy app, a local stand-in for core-records (`services/records`) that loads a local warehouse (raw, staging, marts) and serves the marts with row-level security, and **From the data warehouse** on the home.
- **Light or dark**: a button in the top bar of the shell and every app; the choice is a cookie, applied before the page paints.
- **For app teams**: **Be part of Digital Service** on the landing page and `/developers`, the rules every app follows.
- **ADR 0003** (Proposed): an address for each app under the Digital Service domain, chosen at registration.
- **Local setup**: `scripts/dev.sh` builds GDS from `gds-ds` main at a pinned commit (the apps menu needs `Drawer`, not in a published release yet), starts databases, the identity service from `core-identity-service` develop with its clients and test users, the shell and the apps.
- **View as someone**: an OEF admin sees Digital Service as another person, read only, for 30 minutes, each view recorded. The People page (`/admin/people`), a banner with **Stop viewing** on every page, `POST`/`DELETE /me/view-as` and `GET /people` in the API, `getViewer()` in the SDK. Apps show that person's data and refuse to save; the API refuses App Registry changes while viewing.
- **Demo data**: `scripts/lib/demo-data.sh` adds both test users to the people list and gives the city user two Ready to Report inventories, loaded into the warehouse; `reset-demo` runs it.
- **Docs**: ADR 0001 (Proposed), the demo script (as the OEF admin from start to finish), proposals for the identity service.
- **Tests**: manifest validation and fetching, the registry and "view as" API end to end, the SDK, and in Playwright the demo script step by step plus a smoke test (`e2e/`). Screenshots in `docs/screenshots/`.

### Changed

- In an app, the lockup goes to the app's own start page; the way to the Digital Service home is **Back to your home** in the apps menu.
- Inventory and Risk assessment are back in design, like the other seven: no real app exists yet. The earlier demo apps (`examples/ghgi-demo`, `examples/crva-demo`) are removed.
- `scripts/lib/ensure-env.sh` adds missing keys to an existing `.env`; `dev.sh` removes containers of databases the compose file no longer has.

- `api/`: added `dev`, `db:migrate`, `db:seed` and `schema:sync` scripts (the README's `npm run dev` had no script), `@Public()` on `GET /` so the existing e2e test still passes, and env for the e2e tests.
- `ui/`: replaced the create-next-app page with the shell; `.npmrc` copies the local SDK package (`install-links`).
