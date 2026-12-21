# ADR 0001: How apps plug into the App Shell

- **Status:** Proposed (20 December 2026), for the team review on 21 December
- **Proposed by:** Pablo, on the branch `pablo/app-shell-v0`
- **To decide with:** Milan (App Shell: CC-1424, CC-1425, CC-1430, CC-1443), Tati (App SDK CC-1186, SSO check CC-1187), Cephas (identity service)

## Context

Digital Service is many apps (Inventory, Risk assessment, Climate action plan, Report…) built by different squads. Each squad keeps its own repository, stack, database and deploys. For a city climate team it must still feel like one product: one sign-in, one look, one menu of apps. That is the System workstream's second goal ("apps are standalone and run inside one system").

The App Shell is the part that makes the apps one product. It has three jobs: know which apps exist (the App Registry), show them (the home and the apps menu), and carry the person from one app to another without signing in again.

What we have today:

- **The identity service** (`core-identity-service`, develop): OpenID Connect with authorization code + PKCE, `prompt=none` for silent sign-in, end-session, published keys (JWKS). Clients marked first-party skip the consent screen.
- **GDS**: tokens and React components (`@open-earth-foundation/gds-*`). The published release is 0.1.2; the shell builds `gds-ds` main at a pinned commit because the apps menu needs `Drawer`, which isn't published yet.
- **The Prototype Lab**: the agreed words and layout for the landing page, the top bar, the apps menu and the home.

What we don't have yet: roles and permissions (CC-1428), warehouse APIs for app data (CC-1427), front-channel or back-channel logout in the identity service, a way to register OAuth clients other than by hand, a final name and domain, and the DS AWS account.

## What we compared them on

1. **Independence**: separate repositories, stacks, databases and deploys per squad.
2. **One session**: sign in once; every app picks it up (the CC-1187 matrix: standalone and inside the shell, same session).
3. **Look and feel**: one top bar, one design system, no "am I in another product?" moment.
4. **Security**: cookies, Content Security Policy, what one app can see of another.
5. **Performance**: first load, moving between apps.
6. **Effort for app teams**: what a squad has to learn and build.
7. **Fit with the rings** (System / climate engines / distributions): System provides identity, registry and the frame; distributions (apps, including private ones for one programme) plug in without System code changes.

## Options

### 1. Link-out with single sign-on and a shared top bar

Each app is its own web application at its own address. The shell links to it. The app signs the person in silently against the identity service, and draws the same DS top bar (from the App SDK), with the way home and the apps menu.

### 2. Embedded in an iframe, talking through `postMessage`

The shell draws the frame and loads each app inside an iframe. The two talk through `postMessage` (navigation, title, sign-out, size).

### 3. Runtime micro-frontends

The shell loads each app's code into its own page at runtime: module federation, or web components with a `mount(root, api)` contract like the Prototype Lab's modules.

### How they compare

| | 1. Link-out + SSO + top bar | 2. Iframe + postMessage | 3. Runtime micro-frontends |
| --- | --- | --- | --- |
| **Independence** | Full. Any stack that can do OIDC; own deploy, own database. | Full for code and data; each app must also be framable and speak the message protocol. | Weak. Apps must share a runtime (React version, bundler, module federation config); one bad deploy can break the shell. |
| **One session** | Works with the browser's privacy rules as they are: silent sign-in is a top-level redirect, so the identity cookie is first-party. | Fragile. Silent sign-in inside an iframe needs the identity cookie in a third-party context; Safari blocks that unless identity, shell and apps share one site (domain). | One session by construction (one page), but the shell's token must be shared with app code, which widens what each app can do. |
| **Look and feel** | Same top bar and GDS in every app; a full page load between apps. | Seamless frame; nested scrolling, focus and deep links need care. | Seamless. |
| **Security** | Strong isolation: each app has its own origin, cookies, CSP and token audience. | Good isolation, but `frame-ancestors` must allow the shell, and every message must check its origin. | Weakest: all apps run in one origin with one CSP; a flaw in one app is a flaw in all. |
| **Performance** | One page load per app switch; apps cache their own assets. | Shell stays loaded; each iframe loads a whole app. | Fastest switching once loaded; large shared bundle risk. |
| **Effort for app teams** | Low: register a client, add the SDK, the top bar, a manifest, a health check. | Medium: also the message protocol, framing headers, resize and navigation sync. | High: shared build contract, versioning against the shell, no free choice of stack. |
| **Fit with the rings** | Good: System owns identity, registry and the top bar package; distributions are just URLs in the registry, private ones included. | Good, with the domain caveat. | Poor: System would own every app's runtime. |
| **Ready now** | Yes: this branch runs it end to end. | Needs a shared domain decision first. | Needs a shared runtime decision and a rewrite of every app's entry point. |

## Decision

**For V0.1, apps plug in by link-out with single sign-on and the shared DS top bar.** Embedding stays possible later, app by app: the manifest has `launch.mode` (`link` now, `embedded` later), so the registry and the home don't change when it comes.

We revisit embedding when three things are true: the name and domain are settled (so identity, shell and apps can share one site), the identity service offers a logout that reaches every app without third-party cookies (back-channel logout), and an app has a reason to be embedded that the person would notice.

### What an app team does

1. **A manifest.** Serve `ds-app.json` at `/.well-known/ds-app.json` (JSON Schema: `schemas/app-manifest/v0/`): id, name, tagline, journey stage, workstream, owner squad, status, version, entry address, launch mode, OAuth client id, the permission it will require (`view-app`, not enforced yet), icon, health check address, front-channel logout address.
2. **An OAuth client.** One per app, confidential, first-party, registered in the identity service with redirect URIs `<app>/auth/callback` and `<app>/` (where sign-out lands). The secret travels through 1Password, never Slack or email.
3. **The App SDK** (`packages/app-sdk`, a seed for CC-1186): sign in, silent sign-in, token refresh, sign-out through the shell, and `/auth/frontchannel-logout`.
4. **The DS top bar** (`DsTopBar` from the SDK, on GDS): the lockup ("Inventory, part of Digital Service") that goes to the app's start page, the person's avatar with "Sign out", and the apps menu with "Back to your home".
5. **A health check** at the address in the manifest.
6. **Its own database.** No app reads another's. Data reaches the warehouse through the app's own API ([ADR 0002](0002-data-from-apps-to-the-warehouse.md), CC-1427). Roles and permissions aren't built yet (CC-1428): today every signed-in person can open every live app.
7. **Ask an OEF admin** to register the app's address on the shell's Apps page. The shell reads the manifest, checks it against the schema and shows the app on everyone's home. With the identity service's branch `pablo/ds-sign-in`, a developer can instead register the client and ask to put the app on the home themselves, and the Tech Team reviews it (README, "Developers register their own apps").

`examples/app-template` does 1 and 3 to 6 already; `node scripts/new-app.mjs` copies it. The template is Next.js because most squads already use it and the SDK's first adapter is for it; the SDK's core has no framework code, so another stack needs only a small adapter.

## How it works

### Sign in, then open an app

```mermaid
sequenceDiagram
    autonumber
    actor P as Person (browser)
    participant S as Shell UI :3000
    participant A as Shell API :3001
    participant I as Identity service :4000
    participant G as Dummy app :3101

    P->>S: Open Digital Service, choose "Sign in"
    S->>P: Redirect to /oauth/authorize (client ds-shell, PKCE S256, state, nonce)
    P->>I: Authorize
    I->>P: Sign-in page
    P->>I: Email and password
    I->>P: Identity session cookie, redirect with code
    P->>S: /auth/callback?code
    S->>I: Exchange code + verifier (client secret)
    I-->>S: ID token, access token (15 min), refresh token
    S->>P: Encrypted HttpOnly session cookie, redirect to /home
    P->>S: /home
    S->>A: GET /apps (public), GET /me (Bearer access token)
    A->>I: Check the token's signature (JWKS) and read the profile
    A-->>S: Apps by journey, "is an OEF admin"
    S-->>P: Home: All of Digital Service

    P->>G: Open the Dummy app (a link)
    G->>P: No session here: redirect to /oauth/authorize (client dummy-app, prompt=none)
    P->>I: Authorize, silently
    I->>P: Identity session found: redirect with code, no page shown
    P->>G: /auth/callback?code
    G->>I: Exchange code (client secret)
    I-->>G: Tokens for the Dummy app
    G-->>P: The Dummy app, signed in, with the DS top bar
```

Signing out from any app goes to the shell's `/auth/logout`. It loads each registered app's front-channel logout address in a hidden frame (each app clears its own cookie), then sends the browser to the identity service's end-session, which ends the identity session and returns to the landing page.

### Context

```mermaid
flowchart LR
    person(["City climate team member<br/>or OEF admin"])

    subgraph system["Digital Service: System"]
        shellui["Shell UI<br/>Next.js, ui/<br/>landing, home, apps menu, Apps admin"]
        shellapi["Shell API<br/>NestJS, api/<br/>App Registry, /me"]
        registrydb[("Registry DB<br/>Postgres")]
        identity["Identity service<br/>core-identity-service<br/>OIDC, sessions, users"]
        identitydb[("Identity DB<br/>Postgres")]
    end

    subgraph apps["Apps: one per squad"]
        ghgi["Inventory<br/>own repo, stack, deploy"]
        ghgidb[("Inventory DB")]
        crva["Risk assessment"]
        crvadb[("Risk assessment DB")]
        next["Next app…"]
    end

    warehouse["Data warehouse<br/>ADR 0002, CC-1427"]

    person -->|"signs in, browses"| shellui
    person -->|"opens, works in"| ghgi
    person -->|"opens, works in"| crva
    shellui -->|"OIDC client ds-shell"| identity
    shellui -->|"GET /apps, /me; admin writes"| shellapi
    shellapi --> registrydb
    shellapi -->|"JWKS, userinfo"| identity
    shellapi -->|"reads /.well-known/ds-app.json<br/>when an admin registers an app"| ghgi
    ghgi -->|"its own OIDC client"| identity
    crva -->|"its own OIDC client"| identity
    ghgi -->|"GET /apps for the apps menu"| shellapi
    ghgi --> ghgidb
    crva --> crvadb
    identity --> identitydb
    ghgi -.-> warehouse
    crva -.-> warehouse
```

## Security notes

- **Tokens stay on servers.** Each app, the shell included, is a backend-for-frontend: the browser holds one encrypted (JWE, A256GCM), HttpOnly, SameSite=Lax cookie per app, Secure under https. JavaScript in the page never sees a token.
- **Cookies are per app.** Browsers ignore ports, so on localhost every app shares one cookie jar: each app prefixes its cookie names (`dummy_app_session`). On real domains each app's own host keeps them apart.
- **Silent sign-in is a top-level redirect**, so it doesn't depend on third-party cookies. State, nonce and PKCE are checked on every callback; `returnTo` only accepts paths on the same app.
- **Content Security Policy.** Link-out lets each app keep a strict CSP and `frame-ancestors 'none'`. The one exception is `/auth/frontchannel-logout`, which the shell loads in a hidden frame; it sets cookies only and needs `frame-ancestors` to allow the shell.
- **Registering an app is a server-side fetch**, so it is guarded: only OEF admins (an email allowlist until `oef-admin`, CC-1428), only addresses on an allowlist of origins, no redirects, no credentials in the address, a 5-second timeout and a 64 KB limit. The manifest must pass the schema (unknown fields refused, `x-` extensions allowed).
- **View as someone is read only and recorded.** Only an OEF admin, calling from the shell, can start a view; it lasts 30 minutes and each one is a row in `view_as` (who, whom, start, end). Apps learn about it from the shell's `GET /me`, show that person's data, and refuse changes on their own server. The shell API refuses App Registry changes while a view is open. It isn't in the token: the identity service has no token exchange yet (a proposal for Cephas).
- **The catalogue is public.** `GET /apps` returns names, taglines and addresses, no secrets: the landing page shows it before sign-in.
- **The shell API checks access tokens itself** (RS256, `typ: at+jwt`, issuer, audience, allowed client ids). Today the identity service's audience is its own address for every token; per-API audiences are a proposal for the identity service.
- **Front-channel logout has a limit:** hidden frames only clear an app's cookie when the shell and the app are the same site. Across domains, browsers that block third-party cookies skip it, and the app's own session lasts until it expires (8 hours) or its refresh fails. Back-channel logout in the identity service fixes this; see `docs/identity-proposals-for-cephas.md`.

## Consequences

Good:

- Squads stay independent and can start now with the template.
- The same session works in every browser without third-party cookies.
- Installing an app is data (a registry row from a manifest), not a shell release.

Harder:

- Moving between apps is a page load. The shared top bar keeps the frame steady.
- Every app ships the top bar package and must keep it up to date. The SDK's version is the one thing apps must follow.
- Sign-out across domains needs back-channel logout in the identity service (above).
- OAuth clients are registered by hand until the identity service has a registration API.

## Open questions

1. **Embedding or link-out, long term.** This ADR proposes link-out for V0.1. Is that enough for the "one product" goal, or does a specific app need embedding in V1?
2. **Who owns the App SDK.** This branch seeds it; CC-1186 is Tati's. Where does it live: this repository, `platform-ui`, or its own? Every app depends on it and on the manifest schema, so they may belong with the System's shared code rather than in this private repository.
3. **Domain naming.** One site for identity, shell and apps (subdomains of one domain) keeps embedding and front-channel logout open. Separate domains close them. The name isn't final. A proposal: [ADR 0003](0003-an-address-for-each-app.md).
4. **How apps get data from the warehouse** (CC-1427): API per domain, or a shared records API? It decides what the SDK offers next. A proposal, running locally: [ADR 0002](0002-data-from-apps-to-the-warehouse.md).
5. **The licence.** Decided for this repository (Pablo, 20 December 2026): private, not open source. It has no licence file, `api/package.json` says `UNLICENSED`, and this branch changes no licence. Still open: the App SDK and the manifest schema are what other teams' apps build on. If an app is open source, it needs the SDK under a licence it can use. Which licence do the SDK and the schema get, wherever they live (question 2)?
