# ds-app-shell

Main application shell connecting all of the apps for the GCoM Digital Service.

The shell is what makes the apps one product: one sign-in, one home that lists every app by step of the journey, one apps menu, and an App Registry that OEF admins add apps to. Each app stays its own project: its own repository, stack, database and deploy. How apps plug in, and why: [ADR 0001](docs/adr/0001-how-apps-plug-into-the-shell.md) (Proposed). An app that already exists, with its own sign-in: [ADR 0004](docs/adr/0004-apps-that-already-exist.md) (Proposed), and **Already have an app?** on `/developers`.

## What's here

```
ui/                       Shell UI (Next.js 16): landing, sign-in, home, apps menu, Manage apps, Teams and roles, View as someone, For app teams, Your apps
api/                      Shell API (NestJS 12): App Registry in Postgres, GET /me, people and "view as", developers' apps and their review, teams and roles
packages/app-sdk/         App SDK seed (for CC-1186): Sign in with DS, silent SSO, the DS top bar
schemas/app-manifest/v0/  ds-app.json, the manifest every app serves (JSON Schema)
examples/app-template/    the app a squad copies
examples/dummy-app/       Dummy app: example data, Ready to Report, data to the warehouse (registered, port 3101)
examples/dummy-app-2/     Dummy app 2: from the template, not registered, for the live install (port 3102)
examples/partner-app/     Tree planting tracker: a developer's own app, in testing (port 3103)
services/records/         LOCAL STAND-IN for core-records: loads the local data warehouse, serves its marts (port 3200)
docker-compose.yml        Postgres per app and for the warehouse, and the identity service from core-identity-service develop
scripts/                  dev.sh (one command for all of it), new-app.mjs, docker-build.sh
e2e/                      Playwright: the demo script step by step, developers' own apps, teams and roles, a smoke test, screenshots
docs/                     ADRs, demo script, proposals for the identity service
```

## Run the demo

You need Docker (with Compose v2), Node 22 or later (with nvm installed, `dev.sh` switches to Node 22 itself), and `git`. Then:

```bash
./scripts/dev.sh
```

The first run takes a few minutes: it builds the identity service from `core-identity-service` (develop) and installs everything. Later runs take under a minute. When it's ready it prints the addresses and three local test users (an OEF admin, a city user and a developer) with their passwords. Ctrl-C stops the apps; `./scripts/dev.sh stop` stops the containers.

| | |
| --- | --- |
| Shell | http://localhost:3000 |
| Shell API | http://localhost:3001/apps |
| Identity service | http://localhost:4000 |
| Dummy app | http://localhost:3101 |
| Dummy app 2 (register it live) | http://localhost:3102 |
| Partner app (a developer's own app) | http://localhost:3103 |
| Records service (data warehouse) | http://localhost:3200 |

What it does, in order: makes `.env` with local secrets (the first run; later runs only add keys a newer version needs; never committed), starts the databases and the identity service in Docker, registers the four OAuth clients and the three test users in it, installs dependencies, builds the App SDK, writes each app's env file, migrates and seeds the App Registry, runs the shell UI and API, the three example apps and the records service on your machine, then loads the demo data. Logs go to `.dev/logs/`.

The App Registry starts with the nine Prototype Lab apps, all **in design** (none is built yet), and the **Dummy app**, live, under **Other**: an example app with example data from the Prototype Lab (Riverton is a simulated city).

Before a demo, `./scripts/dev.sh reset-demo` removes apps registered by address, puts the seeded apps back as they were, ends any "view as", and puts back the test users' demo data: the city user's two Ready to Report inventories in the Dummy app, loaded into the warehouse; nothing for the admin; the developer's example partner app in testing, with nothing asked or approved. The walkthrough, as the OEF admin from start to finish, is in [docs/demo-script.md](docs/demo-script.md).

**The data warehouse slice.** When an inventory is made Ready to Report in the Dummy app, the app writes a snapshot of the values its contract lists (`examples/dummy-app/contracts/dummy-to-warehouse.yaml`). The records service reads it through the app's API, loads it into the warehouse's raw, staging and marts (`warehouse-db`, port 5438), and the home shows it under **From the data warehouse**, read back with row-level security. All local: a stand-in for core-records and the warehouse. Why: [ADR 0002](docs/adr/0002-data-from-apps-to-the-warehouse.md).

**GDS 1.0.** Every page is GDS 1.0's page (`AppShell`): the Digital Service ground, the top bar, the content pane and the footer. Apps get it from the App SDK's `DsFrame`; the shell wraps it as `ShellFrame` and `PublicFrame`. GDS 1.0 has no dark mode.

**View as someone.** An OEF admin can see Digital Service as another person sees it, without their password: **View as someone** on the home, then **View as** on a person. Read only, for 30 minutes, and each view is recorded (`view_as` in the shell's database). Every page shows a banner with **Stop viewing**. Apps that use the SDK's `getViewer()` show that person's data and refuse to save; the shell API refuses App Registry changes until the admin stops viewing.

**Teams and roles** (`/admin/team`, a proposal for roles v1). It follows the MVP proposal for roles, permissions and stages (Stefania, 18 December 2026), on the System and identity tables of `ds-data-architecture`. In each city, a City Manager invites City Managers and City Users, chooses a City User's apps, and decides which Support Group Managers see the city's stages. A network's Support Group Managers and Organisation Admins manage the teams of its cities, and every change goes into the city's log. The API checks every call against `api/src/team/team.rules.ts`. An invitation becomes a role the next time that email signs in, if the email can be trusted: when the identity service says it is verified, or outside production while it says nothing (`emailTrusted`). The example teams are four fictional cities in Meridia, two networks and ten people; the city user is a City Manager of Riverton. `reset-demo` puts them back. No email is sent, and no app reads these roles yet (CC-1428, CC-1429).

### GDS: from GitHub Packages

GDS 1.0.0 (`@open-earth-foundation/gds-tokens`, `gds-react`, and `gds-charts` in the Dummy app) is published on GitHub Packages, private to the Open Earth Foundation organisation. `dev.sh` installs it with your GitHub CLI's token, so give that token `read:packages` once:

```bash
gh auth refresh -h github.com -s read:packages
```

Or set `GITHUB_TOKEN` to a token that has it. Every `.npmrc` here reads `GITHUB_TOKEN`; `dev.sh` hands it to the installs only, never to the processes it starts. The lockfiles pin GDS. The handoff for 1.0 (install, moving an app, old and new names) is [`docs/handoff-1.0.md` in gds-ds](https://github.com/Open-Earth-Foundation/gds-ds/blob/main/docs/handoff-1.0.md).

### The sign-in pages proposal

The identity service's sign-in pages in the Digital Service's look are on the branch `pablo/ds-sign-in` of `core-identity-service`, not on `develop` yet: laid out like CityCatalyst's pages in the Digital Service's blue: the app that asked in a blue bar (its logo and name), "Sign in to Digital Service" in one narrow column on white, "Secured by OpenEarth Identity" with the OpenEarth swirl under the form, and the code only for accounts with an authenticator. To run them, add this line to `.env` and rebuild the identity service once:

```bash
IDENTITY_BUILD_CONTEXT=https://github.com/Open-Earth-Foundation/core-identity-service.git#pablo/ds-sign-in
```

```bash
DS_REBUILD_IDENTITY=1 ./scripts/dev.sh
```

Remove the line and rebuild the same way to go back to `develop`. See [proposal 7](docs/identity-proposals-for-cephas.md#7-sign-in-pages-that-look-like-the-service-you-sign-in-to).

The same branch has OpenEarth Identity's admin pages for apps: http://localhost:4000/admin/apps/, signed in as the demo admin (`dev.sh` prints the email and password). There the Tech Team registers an app, sets its name, logo and redirect URIs, and makes a new secret. The shell's own app (`ds-shell`) is protected, through `IDENTITY_PROTECTED_CLIENTS` in `docker-compose.yml`: it can't be deleted or given a new secret, so its sign-in can't be broken from there. See [proposal 5](docs/identity-proposals-for-cephas.md#5-registering-a-client-from-a-service).

### Developers register their own apps

With the same branch, a developer registers their app themselves, at http://localhost:3000/developers/apps (**Your apps**, linked from `/developers`), signed in with their OpenEarth account:

1. **Register**: the app's name and address. They get its client ID and secret at once, shown once. The app is **in testing**: only they can sign in to it. The identity service sends anyone else back to the app without signing them in.
2. **Ask to put it on the home**: its address, step of the journey, who is behind it and what it does for cities. The shell reads the app's manifest, which must name the developer's own client ID. The request is also the app's request in OpenEarth Identity to let everyone sign in, so both show it waiting.
3. **The Tech Team reviews** it at the top of **Manage apps**: **Approve** (with the step) puts the app on the home and lets everyone sign in to it; **Decline** sends a reason the developer sees, here and in OpenEarth Identity. Every app is reviewed, every time: an approved app vouches for nothing else of its developer's.
4. The Tech Team sees approved apps under **Put on the home by developers** and can **Take down** one, with a reason the developer sees: it leaves the home and goes back to testing. To put it back, the developer asks again and the Tech Team reviews it.

An OEF admin who registers an app under **Register an app** in Manage apps reviews it by doing so: the shell also lets everyone sign in to the app the manifest names, with the admin's own token, so the admin must be an OpenEarth Identity admin too. Each of these decisions is kept in the app's review history in OpenEarth Identity, with who made it.

Every call to the identity service carries the person's own token from the shell (`IDENTITY_DEVELOPER_PORTALS: ds-shell` in `docker-compose.yml`), so the shell holds no key for it. The shell keeps the requests (`publish_request`); the identity service keeps each app's developer, its test mode and its review history. Locally, the example partner app (`examples/partner-app`, http://localhost:3103) belongs to the demo developer, in testing; `dev.sh` prints their email and password, and `reset-demo` puts everything back.

### Docker images

```bash
scripts/docker-build.sh
```

It builds `ds-shell-ui:local` and `ds-shell-api:local` with `ui/Dockerfile` and `api/Dockerfile`. The UI image takes the App SDK as a named build context (`app-sdk`) and installs GDS from GitHub Packages with a build secret (`github_token`, from `GITHUB_TOKEN` or the GitHub CLI), so the token is in no image layer. Run the API's migrations once with `docker run --rm -e DATABASE_URL=… ds-shell-api:local npm run db:migrate`.

### If the identity service won't build

```bash
DS_DEV_FAKE_LOGIN=true ./scripts/dev.sh
```

DEV ONLY: no identity service; "Sign in" signs in a fixed test user (`dev.user@example.org`, an admin) in the shell and every app. The shell API accepts that user only while the same flag is on, and refuses to start with it in production. Without the identity service there is no "view as" demo data and no developers' own apps.

## Plug in a new app

What a squad does to add an app to Digital Service. The reasons are in the [ADR](docs/adr/0001-how-apps-plug-into-the-shell.md#what-an-app-team-does).

1. **Make the app from the template.**

   ```bash
   node scripts/new-app.mjs examples/my-app --id my-app --name "My app" \
     --tagline "What it helps a city do" --stage Implement --workstream "My workstream" \
     --squad "My squad" --icon flag --port 3104 --client my-app
   ```

   Stages: Plan, Implement, Monitor, Report, Across the journey, Other. The stage is the app's proposal; the OEF admin chooses when registering it. Use the id from `ds-data-architecture` when the app has one (`ghgi`, `crva`, `cap`, `report`). A team with its own repository copies `examples/app-template` there instead.

2. **Register its OAuth client** in the identity service: first-party, confidential, redirect URIs `http://localhost:3104/auth/callback` and `http://localhost:3104/`. Locally, add it to `scripts/identity/clients.local.json` and its secret to `.env` as `MY_APP_CLIENT_SECRET` (16 characters or more), then run `docker compose up identity-seed`. In a shared environment, ask Cephas; the secret travels through 1Password.

3. **Give it a database.** Locally, copy a `*-db` service in `docker-compose.yml`. The app owns it; no other app reads it.

4. **Configure it.** Copy `env.example` to `.env.local` and fill in the client secret, a session secret (`openssl rand -base64 32`), the cookie prefix (unique per app) and `DATABASE_URL`.

5. **Check what it serves.**

   ```bash
   cd examples/my-app && npm install && npm run dev
   curl http://localhost:3104/.well-known/ds-app.json   # the manifest
   curl http://localhost:3104/api/health                # {"status":"ok"}
   ```

6. **Register it in the shell.** Sign in as an OEF admin, open **Manage apps** on the home (`/admin/apps`), enter `http://localhost:3104`, choose the **Step of the journey** and **Register app**. The shell reads the manifest, checks it against the schema and adds the app to everyone's home and apps menu, under that step. Locally, the app's address must be in the API's `APP_MANIFEST_ALLOWED_ORIGINS` (`scripts/lib/write-env.mjs` allows ports 3101 to 3104).

From then on the app is the squad's: change its manifest and version, and an admin can move it to another step, mark it live or in design, or remove it, on the same page.

A developer outside the Tech Team does steps 2 and 6 themselves, on **Your apps**: see [Developers register their own apps](#developers-register-their-own-apps).

To hand data to the data warehouse as well, copy what the Dummy app does: a contract, a snapshot table written when data is final, `/api/records/snapshots`, and `recordsPath` in the manifest ([ADR 0002](docs/adr/0002-data-from-apps-to-the-warehouse.md)). The rules every app follows are also on the shell's **For app teams** page (`/developers`).

## Quick start, piece by piece

`./scripts/dev.sh` does all of this. To run one part on its own, first make the root `.env` that `docker-compose.yml` reads, if `dev.sh` hasn't already: `scripts/lib/ensure-env.sh`.

### API

```
cd ds-app-shell/api
npm install
bash scripts/start-db.sh     # starts a local Postgres via Docker
cp env.example .env          # configure environment
npm run db:migrate && npm run db:seed
npm run dev
```

Endpoints: `GET /health`, `GET /apps` and `GET /apps/:id` (public); `GET /me`; for OEF admins `POST /apps` (`{ "manifestUrl": …, "stage"?: … }`), `PATCH /apps/:id` (`{ "status"?: "live" | "in-design", "stage"?: … }`), `DELETE /apps/:id`, `GET /people`, and `POST` and `DELETE /me/view-as`; for developers `/developer/apps…`, and for the Tech Team's review `/developer/requests…`. Admins are the emails in `SHELL_ADMIN_EMAILS` until the `oef-admin` role exists (CC-1428).

### UI

```
cd ds-app-shell/ui
npm install
cp env.example .env.local    # the ds-shell client secret and a session secret
npm run dev
```

The UI needs the identity service (or `DS_DEV_FAKE_LOGIN=true`) and the API.

`npm install` also builds the App SDK the UI uses (`packages/app-sdk`, whose `dist/` isn't in git): npm runs the SDK's `prepare` script when it copies it in, and the first time that script installs the SDK's own dependencies. npm copies it once, so after changing the SDK remove the copy and install again (the `prepare` script rebuilds it first): `rm -rf node_modules/@open-earth-foundation/ds-app-sdk && npm install`. `dev.sh` copies the latest build in on every start. The example apps work the same way.

## Tests

```bash
cd api && npm test              # manifest validation and fetching (unit)
cd api && npm run test:e2e      # the registry API end to end, on a test database (needs shell-db running)
cd packages/app-sdk && npm test # SDK: redirects, cookies, config, the manifest, the theme script
cd services/records && npm test # the warehouse's contract mapping and keys
cd e2e && npm install && npm test   # Playwright, on the running demo (below)
```

The Playwright tests drive the Google Chrome installed on your machine (`PW_CHANNEL=chromium` after `npx playwright install chromium` otherwise). Run `./scripts/dev.sh reset-demo` before and after them.

- `demo-script.spec.ts` follows [docs/demo-script.md](docs/demo-script.md) as the OEF admin.
- `self-service.spec.ts` follows [Developers register their own apps](#developers-register-their-own-apps). It needs the identity service from the branch `pablo/ds-sign-in` (above). With `develop`, run the others only: `npx playwright test demo-script smoke`.
- `roles.spec.ts` follows Teams and roles as the OEF admin and as the city user, a City Manager of Riverton. It undoes its changes, but the log keeps them until `reset-demo`. `ROLES_SHOTS=<folder>` saves its screenshots.
- `smoke.spec.ts` signs in as the city user.
- `SCREENSHOTS=1 npx playwright test screenshots` retakes `docs/screenshots/`.

## Licence

This repository won't be open source (Pablo, 20 December 2026). It has no licence file, and this branch doesn't add one. Two questions are open:

- The repository is public on GitHub. Should it stay public, given that it won't be open source?
- The App SDK and the manifest schema are what other teams' apps build on, and those apps may be open source. See the ADR's open questions. On 22 December the team leaned towards open source, or at least a free package, for the identity service and the libraries; Joaquin is checking the legal side.
