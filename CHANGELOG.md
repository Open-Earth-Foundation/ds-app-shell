# Changelog

## Unreleased: App Shell v0 (branch `pablo/app-shell-v0`, 20 December 2026)

A proposal for review. Nothing here is deployed.

### Added

- **App Registry** in the API: apps stored in Postgres from their `ds-app.json` manifests. `GET /apps`, `GET /apps/:id` (public), `GET /me`, and for OEF admins `POST /apps` by manifest address, `PATCH /apps/:id` (status), `DELETE /apps/:id`. Seeded with the nine Prototype Lab apps.
- **ds-app.json v0**, the app manifest, as a JSON Schema in `schemas/app-manifest/v0/`.
- **Shell UI**: the landing page (Prototype Lab landing v1), Sign in with DS, the home by journey and the apps menu (Prototype Lab frame v2), sign-out everywhere, and the Apps page for OEF admins.
- **App SDK seed** (`packages/app-sdk`, for CC-1186): OIDC with PKCE, silent sign-in, refresh, sign-out through the shell, the DS top bar on GDS.
- **Example apps**: a template, Inventory and Risk assessment (live), and an example app to register live. `scripts/new-app.mjs` makes a new one.
- **Local setup**: `scripts/dev.sh` builds GDS from `gds-ds` main at a pinned commit (the apps menu needs `Drawer`, not in a published release yet), starts databases, the identity service from `core-identity-service` develop with its clients and test users, the shell and the apps.
- **Docs**: ADR 0001 (Proposed), the demo script, proposals for the identity service.
- **Tests**: manifest validation and fetching, the registry API end to end, the SDK, and a Playwright smoke test of the whole walkthrough (`e2e/`). Screenshots in `docs/screenshots/`.

### Changed

- `api/`: added `dev`, `db:migrate`, `db:seed` and `schema:sync` scripts (the README's `npm run dev` had no script), `@Public()` on `GET /` so the existing e2e test still passes, and env for the e2e tests.
- `ui/`: replaced the create-next-app page with the shell; `.npmrc` copies the local SDK package (`install-links`).
