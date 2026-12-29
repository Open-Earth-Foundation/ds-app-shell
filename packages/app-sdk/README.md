# @open-earth-foundation/ds-app-sdk (seed)

**A seed, written for Tati to take over or replace.** The App SDK is CC-1186. This package is the smallest version the App Shell v0 demo needed. It is here to show the shape and to be taken apart: keep what helps, change the rest. Nothing outside this repository depends on it yet.

It gives a Digital Service app four things:

1. **Sign in with DS**: OpenID Connect authorization code flow with PKCE (S256), state and nonce, against the identity service (core-identity-service). Each app is its own OAuth client.
2. **Silent single sign-on**: an app first asks with `prompt=none`. If the person already signed in on the shell, they land in the app signed in, without seeing a page. If not, the app shows "Sign in".
3. **Session, refresh and sign-out**: the tokens sit in an encrypted, HttpOnly cookie on the app's server (never in the browser's JavaScript). The access token is refreshed before it expires (refresh tokens rotate). "Sign out" goes through the shell, which signs the person out of every app, then ends the DS session.
4. **The DS top bar**: the same bar in every app (lockup, avatar with "Sign out", the apps menu), built on `@open-earth-foundation/gds-react` and GDS tokens.

## Entry points

| Import | What | Runs |
| --- | --- | --- |
| `@open-earth-foundation/ds-app-sdk` | `createDsAuth` (framework-agnostic core on [openid-client](https://github.com/panva/openid-client) v6), `defineDsApp` (the `ds-app.json` manifest), `fetchDsCatalogue`, `fetchDsViewer` | server |
| `@open-earth-foundation/ds-app-sdk/next` | `createDsNext`: one route handler for `/auth/*`, `getSession()`, `getViewer()`, `proxy()`; `manifestRoute`, `healthRoute` | Next.js 16 server |
| `@open-earth-foundation/ds-app-sdk/react` | `DsTopBar`, `DsAppTile`, `DsIcon` | client component |
| `@open-earth-foundation/ds-app-sdk/top-bar.css` | top bar and apps menu layout, GDS tokens only | CSS |

## Use it in a Next.js app

```ts
// src/lib/ds.ts
import { createDsNext } from '@open-earth-foundation/ds-app-sdk/next';
export const ds = createDsNext({ shellUrl: process.env.DS_SHELL_URL });

// src/app/auth/[action]/route.ts      (login, callback, logout, frontchannel-logout)
import { ds } from '@/lib/ds';
export const GET = ds.routeHandler;
export const POST = ds.routeHandler;

// src/proxy.ts                         (refresh, and silent sign-in on every page)
import type { NextRequest } from 'next/server';
import { ds } from '@/lib/ds';
export default function proxy(request: NextRequest) {
  return ds.proxy(request);
}

// any server component
const session = await ds.getSession(); // { user: { sub, email, name }, accessToken, ... } or null
const viewer = await ds.getViewer(); // whose data to show: see "View as someone" below
```

`examples/app-template` is a complete app built this way.

### The frame and the top bar

```tsx
// src/app/layout.tsx
import { DsFrame } from '@open-earth-foundation/ds-app-sdk/react';
import '@open-earth-foundation/gds-tokens/css';
import '@open-earth-foundation/gds-tokens/fonts.css';
import '@open-earth-foundation/gds-react/styles.css';
import '@open-earth-foundation/ds-app-sdk/top-bar.css';

<html lang="en">
  <body>
    <a className="skip-link" href="#main">Skip to content</a>
    <DsFrame current={{ id, name, icon }} homeUrl={`${shellUrl}/home`} apps={apps} user={user} actor={actor}>
      {children}
    </DsFrame>
```

`DsFrame` is GDS 1.0's page (`AppShell`): the Digital Service ground, `DsTopBar`, the content pane (`<main id="main">`, so pages render their content with no `<main>` of their own) and the footer. `paneClassName` styles the pane, `footerLinks` and `footerCopyright` fill the footer, and `tool` sets another tool's ground (GDS `data-gds-tool`).

`DsTopBar` alone is GDS's `TopBar` on the Digital Service ground; put it in `AppShell.Top`. On the shell, it starts with the GCoM Digital Service logo, which leads home. In an app, it starts with the app's lockup ("My app, part of Digital Service"), which goes to the app's own start page (`appHomeUrl`, default `/`); the way back to the Digital Service home is **Back to your home** in the apps menu. With `user={null}` it is the public bar: `links`, and **Sign in** when you pass `signInUrl`. GDS 1.0 has no dark mode.

### Data for the warehouse

An app that hands data to the DS data warehouse says where in its manifest:

```ts
defineDsApp(baseUrl, { ...app, recordsPath: { path: '/api/records/snapshots', contract: 'my-app-to-warehouse' } });
// → "records": { "snapshotsUrl": "<baseUrl>/api/records/snapshots", "contract": "my-app-to-warehouse" }
```

`examples/dummy-app` shows the rest: the contract, the outbox and the endpoint. Why: ADR 0002.

### View as someone

An OEF admin can view Digital Service as another person, read only, for 30 minutes (from **View as someone** on the shell's home). The shell records each view. An app finds out by asking the shell, which `getViewer()` does (`GET ${DS_SHELL_API_URL}/me` with the session's token):

```ts
const viewer = await ds.getViewer();
// null when signed out, otherwise:
// { user,        whose data to show: the signed-in person, or the person being viewed
//   actor,       the admin who is viewing, or null
//   readOnly,    true while viewing: show, never save
//   viewEndsAt }
```

Show `viewer.user`'s data, pass `user` and `actor` to `DsTopBar` (it shows the "Viewing as" banner and **Stop viewing**), and refuse every change on the server while `viewer.readOnly`. If the shell can't be reached, `getViewer()` falls back to the signed-in person. An app that only calls `getSession()` keeps showing the signed-in person's own data.

### Variables

| Variable | Example | |
| --- | --- | --- |
| `DS_OIDC_ISSUER` | `http://localhost:4000` | identity service, public address |
| `DS_OIDC_INTERNAL_URL` | `http://identity:3000` | optional: where the server reaches it, if different |
| `DS_OIDC_CLIENT_ID` | `ghgi-demo` | this app's client |
| `DS_OIDC_CLIENT_SECRET` | | from 1Password; leave empty for a public client |
| `DS_APP_URL` | `http://localhost:3101` | this app's public address |
| `DS_COOKIE_PREFIX` | `ghgi_demo` | unique per app: on localhost all apps share one cookie jar |
| `DS_SESSION_SECRET` | | 32+ random characters, encrypts the cookies |
| `DS_SHELL_URL` | `http://localhost:3000` | for "Sign out" and the way home |
| `DS_SHELL_API_URL` | `http://localhost:3001` | for the apps menu (public `GET /apps`) and `getViewer()` (`GET /me`) |

The client must be registered in the identity service with redirect URIs `${DS_APP_URL}/auth/callback` and `${DS_APP_URL}/` (the second is where sign-out lands).

## Decisions worth questioning

- **Confidential clients, tokens on the server.** Each app is a backend-for-frontend: the browser holds an encrypted cookie, not tokens. It works for Next.js apps; a static single-page app would need a public client (supported: leave the secret out) and its own token storage.
- **Cookie, not a session store.** The session is a JWE (`dir`, `A256GCM`) in a cookie, so apps need no Redis. It holds the access and refresh tokens, not the ID token, to stay small.
- **Sign-out goes through the shell.** The identity service has end-session but no front-channel or back-channel logout yet. The shell's sign-out page loads each app's `/auth/frontchannel-logout` in a hidden frame, then ends the DS session, sending the person's ID token as `id_token_hint` so OpenEarth Identity ends it without asking. Without the hint it asks the person first, so no page can sign anyone out behind their back. A proposal for the identity service is in `docs/identity-proposals-for-cephas.md`.
- **"View as" lives in the shell, not in the token.** The identity service has no token exchange yet, so the shell keeps the record and apps ask it. An API that only reads the token doesn't know about the view. Token exchange with an `act` claim is in the proposals for the identity service.
- **Next.js first.** The core has no framework code. Adapters for other stacks can sit next to `next.ts`.
- **Icons** are the Prototype Lab's, until GDS ships icons.

## Scripts

`npm run build` (tsc to `dist/`), `npm run typecheck`, `npm test` (Vitest).

The licence of this package is not set: it is marked `private`. See the open questions in the top-level README.
