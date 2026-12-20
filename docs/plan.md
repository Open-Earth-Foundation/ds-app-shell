# Plan: App Shell v0 (branch `pablo/app-shell-v0`)

Written Sunday 20 December 2026, before coding. This branch is a proposal for Monday's team review
(21 Dec) and Tuesday's stakeholder demo (22 Dec). Milan owns CC-1424, CC-1430, CC-1443 and CC-1425:
everything here is laid out so he can merge it or cherry-pick commits from it.

## What the demo has to show

1. Open the Digital Service and sign in once.
2. Land on a home that lists every DS app, grouped by journey.
3. Open an app already signed in, then come back.
4. Watch an OEF admin install a new app, which then appears on the home.

Plus a written proposal of how apps plug into the shell (`docs/adr/0001-how-apps-plug-into-the-shell.md`).

## Shape

```
ds-app-shell/
  ui/                      Milan's Next.js app: landing, home, apps menu, admin page (the shell's BFF)
  api/                     Milan's NestJS app: App Registry (Postgres), GET /me
  packages/app-sdk/        Sign in with DS (OIDC + PKCE, silent SSO, refresh, logout) + DS top bar
  examples/app-template/   the app a squad copies
  examples/ghgi-demo/      copy of the template: Inventory placeholder
  examples/crva-demo/      copy of the template: Risk assessment placeholder
  examples/dummy-app/      copy of the template, not seeded: the live "install" moment
  schemas/app-manifest/v0/ the ds-app.json JSON Schema
  docker-compose.yml       databases + local identity service + client registration
  scripts/dev.sh           one command: infra in Docker, apps on the host
  docs/                    ADR, demo script, identity proposal for Cephas
```

Local addresses: shell ui `:3000`, shell api `:3001`, identity `:4000`, ghgi-demo `:3101`,
crva-demo `:3102`, dummy-app `:3103`. Each app has its own Postgres container and its own OIDC client.

## Steps and time boxes

A working demo exists at the end of every step. Commit and push after each one.

| # | Step | Box | Done when |
|---|------|-----|-----------|
| 0 | Read repos, write this plan, branch | 45 min | this file is committed |
| 1 | Shell UI with the seeded registry and placeholder login | 2 h | landing, home grouped by journey, apps menu, from GET /apps backed by Postgres; a DEV-ONLY user behind a flag |
| 2 | Real login | 1.5 h | identity from `core-identity-service` develop runs in Docker; sign in, home, sign out through end-session |
| 3 | SDK, template, demo apps with SSO | 2 h | ghgi-demo and crva-demo open signed in, save and read back a record in their own database |
| 4 | Live install | 1 h | admin registers dummy-app by manifest URL and it appears on the home |
| 5 | ADR and docs | 1.5 h | ADR 0001, README "plug in an app", demo script, changelog |
| 6 | Polish | rest | tests (Vitest, one Playwright smoke), keyboard and focus, tablet width, screenshots |

## Decisions taken up front (explained in the ADR and README)

- Link-out apps with SSO and a shared top bar for V0.1. Embedding later, through the manifest's `launch.mode`.
- The shell UI is a backend-for-frontend: tokens stay on the server in an encrypted, HttpOnly cookie.
  The shell API is a resource server: it verifies the identity service's access tokens (RS256, JWKS).
- Every app, the shell included, is an OIDC client of the identity service. Silent SSO is `prompt=none`
  against the identity session; nobody reads another app's cookie.
- The registry stores manifests fetched from `/.well-known/ds-app.json`. `GET /apps` is public (it is
  the catalogue the landing page shows); writes need an admin (email allowlist until `oef-admin`, CC-1428).
- Ids reuse `ds-data-architecture` (`ghgi`, `crva`, `cap`, `report`); the other five keep the Prototype
  Lab ids until the data team names them.
- Names, taglines and journey words come from the Prototype Lab (`module.json`, frame v2, landing v1).
- GDS: `@open-earth-foundation/gds-*` built from `gds-ds` main at a pinned commit (`scripts/lib/gds-ref`), because
  the apps menu uses `Drawer`, which no published release has yet (0.1.2 doesn't). No raw colours or sizes.

## Risks and fallbacks

- GDS from source depends on the public gds-ds repo at the pinned commit; `DS_GDS_FROM_REGISTRY=1` switches to
  the published packages once a release has `Drawer`.
- Local identity too hard: fall back to identity.openearth.dev (ask Pablo), then to a DEV-ONLY fixed user
  behind `DS_DEV_FAKE_LOGIN=true`, labelled on screen.
- Cookies on `localhost` ignore the port, so every app names its cookies (`ds_shell_*`, `ghgi_demo_*`)
  and keeps them small.
