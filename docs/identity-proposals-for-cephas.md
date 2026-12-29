# Proposals for the identity service (for Cephas)

From building the App Shell v0 demo against `core-identity-service` develop (commit d773166, 20 December 2026). Nothing here changes `develop`. Where a proposal is also code, the code is on the branch `pablo/ds-sign-in`, with no pull request, for Cephas to decide on.

## What the identity service already covers

Almost everything the shell and the apps need. The demo uses, as they are:

- One sign-in for every app: authorization code with PKCE, one confidential client per app.
- Silent sign-in (`prompt=none`): an app picks up the session without a second sign-in.
- Refresh tokens, discovery and JWKS.
- Sign-out at the identity service (`end_session_endpoint`).
- An admin API for clients (`/api/admin/clients`), for a signed-in identity admin.
- Admin rights only for verified emails, in the identity service's own admin check.

None of the points below blocks the demo: the shell works around each one today. They matter when apps run on their own domains, with real users. In the order they would help:

## 1. `email_verified` in the ID token and userinfo

**Today:** the claims carry `email` and `name`, not `email_verified` (`IdentityClaimsService.ts` says it is left out until the identity service decides how to report it). People can sign in before verifying their email.

**Why it matters:** until the OEF admin role exists (CC-1428), the shell decides who is an OEF admin by email. Without `email_verified`, someone could register an unverified account with an admin's address. The identity service already guards its own admin pages this way (`lib/admin.ts` requires `emailVerifiedAt`).

**Proposal:** add `email_verified` (from `email_verified_at`) to the ID token and to userinfo. The shell would then refuse admin rights to unverified emails.

## 2. Back-channel logout (OpenID Connect Back-Channel Logout 1.0)

**Today:** end-session ends the identity session and returns to the client's `post_logout_redirect_uri`. Other apps keep their own sessions.

**Workaround in the shell:** the shell's sign-out page loads every registered app's `/auth/frontchannel-logout` in hidden frames before calling end-session. That works while the shell and the apps are on the same site (localhost today). Across domains, browsers that block third-party cookies skip it, and the apps stay signed in.

**Proposal:** a `backchannel_logout_uri` per client. On end-session, the identity service POSTs a signed logout token (`sid`, `sub`, `events`) to each client the session signed in to. The SDK would verify it and drop the matching session.

## 3. Per-API audiences

**Today:** every access token has `aud` = the identity service's public address. Any API that trusts the identity service accepts any client's token.

**Workaround in the shell:** the shell API checks which client a token was issued to, and accepts only the shell and registered apps.

**Proposal:** an audience per resource (RFC 8707 `resource` parameter, or a configured audience per client). The shell API would then accept only tokens meant for it.

## 4. "View as someone" (impersonation) in the token

**Today:** the identity service has no token exchange or impersonation (`grant_types_supported` is `authorization_code` and `refresh_token`).

**Workaround in the shell:** the demo has "View as someone" for OEF admins. The shell records each view (who, whom, when; read only, 30 minutes), and apps ask the shell's `GET /me` whom to show. It works for apps that use the App SDK. An API that only reads the token doesn't know about the view.

**Proposal, if we want it in the token [confirm]:** token exchange (RFC 8693). An admin's token is exchanged for a short-lived, read-only token for the other person, with an `act` claim naming the admin. Every app and API would then see the view in the token itself, and the identity service would hold the record.

## 5. Registering a client from a service

**Today:** the admin API creates clients, for an identity admin signed in to the identity service in a browser. Locally, `scripts/identity/seed-local.cjs` writes clients to the database directly.

**Proposal:** let a service call the client API with a service key, as `/api/internal/users` already allows. The shell's "Register an app" could then register the app's client in the same step. Nice to have: registering clients by hand is fine while there are few apps.

**Admin pages, proposed as code** on the same branch as proposal 7 (`pablo/ds-sign-in`, three more commits). Registering by hand had no pages, and a client could not be changed without deleting it, which changes its id. Modelled on CityCatalyst's OAuth client admin, in the GDS app shell:

- `feat(clients)`: `PATCH /api/admin/clients/{clientId}/` changes name, description, logo, redirect URIs and the trusted setting, keeping the id and the secret. `POST /api/admin/clients/{clientId}/secret/` makes a new secret, returns it once and keeps only the hash; registration can make one too (`generateSecret`). Changes from a browser must come from the identity service's own pages (an `Origin` from another site gets 403); scripts send no `Origin` and still need an admin's session.
- `feat(admin)`: `/admin/apps/` for the addresses in `IDENTITY_ADMIN_EMAILS`. The list (logo, client ID, server or browser app, trusted, where it returns to, registered); register an app, with its secret shown once and a Copy button; an app's page with the same fields, a preview of its sign-in page, what its developers need (client ID, issuer, discovery), a new secret and delete, each behind a dialog. A signed-in person without admin rights is told so. Apps listed in `IDENTITY_PROTECTED_CLIENTS` (locally `ds-shell`) can't be deleted or given a new secret: the page shows a "Protected app" note instead and the API answers 409, so nobody breaks the platform's own sign-in by mistake.
- Tests: 35 pass (six new: editing, a new secret replacing the old one, the `Origin` check, and protected apps).

Locally: http://localhost:4000/admin/apps/, signed in as the demo admin.

![The apps in OpenEarth Identity's admin](mockups/identity-admin-apps.png)

![One app: its sign-in page and how it connects](mockups/identity-admin-app.png)

**Developers registering their own apps, proposed as code** (same branch, three more commits, then four from a review). Instead of a service key for the shell, the developer acts with their own token: they register the app themselves from Digital Service, and the identity service decides what they may do. Like a "Google Cloud console" with a review before the app is on the home.

- `feat(clients)`: a migration adds `OAuthClient.owner_user_id` (the developer; null when the Tech Team registered it; `ON DELETE SET NULL`), `OAuthClient.testing`, and an `ApprovedDeveloper` table. `/api/developer/*` takes a Bearer access token, only from the clients in `IDENTITY_DEVELOPER_PORTALS` (locally `ds-shell`), for a verified email: the developer lists, registers (in testing, never trusted, secret made and shown once, at most 10 apps), changes, re-secrets and deletes their own apps. `publish` (everyone may sign in) is for an approved developer's own app or an admin; `unpublish` for the owner or an admin, and it removes everyone else's grants and refresh tokens, so their access stops at once. `PUT`/`DELETE /api/developer/approvals/{sub}/` for admins (all replaced on 29 Dec by a review per app, below). Sign-in: an app in testing sends anyone but its developer back with `access_denied`, "This app is in testing: only its developer can sign in.", checked when deciding, when issuing a code and again when the code is redeemed. A portal token works only while the person's grant for the portal is in place, as with introspection.
- `feat(admin)`: the list shows who registered each app (its developer or the Tech Team) and a Testing badge; an app's page has a Developer card (approve or take back) and a "Who can sign in" card (let everyone sign in, or back to testing).
- The review (`fix(clients)`, `fix(login)`, `fix(admin)`, `docs`): the 10-apps limit holds under parallel requests; the email, reset and home pages keep the sign-in layout; admin focus, screen-reader messages and tablet width.
- Tests: 45 pass. `tests/developer.jest.ts` is new.

**Registering in OpenEarth Identity itself, and its developer docs** (same branch, six more commits). Registering only from Digital Service made OpenEarth Identity depend on one portal, and it had no docs of its own.

- `feat(developer)`: `/api/developer/*` also takes the person's session on OpenEarth Identity's own pages (a change sent from another site's page gets 403, as on the admin API; a bad Bearer token never falls back to the cookie). A developer who isn't approved asks an admin to let everyone sign in (`POST`/`DELETE …/publish-request/`, kept as `OAuthClient.publish_requested_at`, a migration); opening the app, putting it back in testing or an admin's decline answers it.
- `fix(oauth)`: the token, revocation and introspection endpoints answered errors as `{ error: { message } }`, which client libraries can't read (the App SDK looks for `invalid_grant` to tell a spent refresh token from a failure). They now answer as RFC 6749 section 5.2 says (`invalid_grant`, `invalid_client` with a 401, `unsupported_grant_type`, `invalid_request`), and userinfo as RFC 6750 says (`invalid_token`, a 403 `insufficient_scope`). Discovery's `service_documentation` points at the docs below.
- `feat(developers)`: **Your apps** at `/developers/apps/`, for anyone with a verified email: register an app (secret shown once), its page (sign-in preview, how to connect, who can sign in, a new secret, delete). The admin's app cards are shared, with a scope. The admin list shows apps waiting for an answer, and an app's page can decline. One frame for the signed-in pages (Docs, Your apps, Admin).
- `docs(developers)`: public developer docs at `/developers/`: quick start with openid-client 6, registering, the flow on the wire, tokens and claims, refresh, sign-out, protecting an API, errors, the developer API, all endpoints, what isn't there yet.
- `feat(account)`: **Apps with access** on the account page: the apps a person let in, and removing one (refused from another site's page).
- `fix(csrf)`: every sign-in page asked for a CSRF token and replaced the browser's `op_csrf` nonce, so with two sign-in tabs open only the last one could send its form ("Invalid CSRF token."). The token endpoint now keeps a well-formed nonce the browser already has, so every tab holds the same token.
- Tests: 66 pass. `tests/csrf.jest.ts` is new.

**Before outside apps** (same branch, six more commits, 29 Dec). An architecture review of the Identity and the shell listed what had to hold before any app outside the Tech Team signs people in. These close the Identity's part:

- `fix(clients)`: redirect URIs and logos must be https; plain http only on `localhost`, `127.0.0.1` or `[::1]`, and never with a username or password in the address. Registering or changing an app with any other answers 422.
- `fix(oauth)`: sign-out (`/oauth/end-session/`) ends the session at once only with an `id_token_hint` for the person signed in (an expired one is fine; the app comes from its `aud` when `client_id` is missing). Otherwise it asks on a new page, `/signout/`, "{App} asked to sign you out of OpenEarth Identity", with Sign out (a `POST` with the CSRF token) and Stay signed in. It goes back only to a registered `post_logout_redirect_uri`, with `state`. The shell's App SDK now keeps the ID token and sends it.
- `feat(oauth)`: consent per scope. `OAuthClientAuthz.scope` (a migration, filled from each person's live refresh tokens) keeps what the person allowed; an app that asks for a scope they never allowed is asked again, for the new scopes only. Apps with access says what each app can do.
- `feat(clients)`: a review per app, not per developer. `ApprovedDeveloper` and its routes are gone. Opening an app to everyone (`POST …/publish/`) is for admins only, app by app; an admin declines a request with a reason the developer sees; every decision (opened, declined, back to testing) is kept in `OAuthClientReview` with who made it and why, and both the admin and the developer see the history. An app the admin pages register starts in testing, owned by that admin, like anyone's. `requireAdmin` reads the session from the request in API routes, so the admin routes are tested.
- `feat(clients)`: an admin may read any app from a developer portal (`GET /api/developer/clients/{id}/`), because the shell's Tech Team reviews apps they don't own; changing and deleting stay with the developer there.
- Tests: 74 pass. `tests/end-session.jest.ts` is new.

The shell side of the same review: every request waits for the Tech Team and is also the app's request in OpenEarth Identity, a decline or take-down there carries the same reason, an admin's install by manifest opens the app's sign-in as their recorded review, and the warehouse gives an app's token only the rows that app wrote. Still open, and named as next steps rather than done: a token audience per API (RFC 8707), so an app's token can't be replayed at another API; a list of scopes each app may ask for; and telling the shell when an app is put back in testing in OpenEarth Identity while it is on the home.

The Digital Service side is on `pablo/app-shell-v0`: **Your apps** (`/developers/apps`) and the review at the top of **Manage apps**. Your apps says the sign-in lives in OpenEarth Identity and links to its docs and Your apps; an app registered in either place is the same app. See the README, "Developers register their own apps". [confirm with Cephas: owner and testing on `OAuthClient`, or a separate table; whether changing a published app's name, logo or redirect URIs should send it back to review]

## 6. Tokens for services (client credentials)

**Today:** no grant for one service calling another as itself (`grant_types_supported` is `authorization_code` and `refresh_token`).

**Workaround in this branch:** the Dummy app and the local data warehouse share a key, generated into `.env` (ADR 0002). Each app that hands data to the warehouse needs its own.

**Proposal:** the client credentials grant for confidential clients, with an audience per API (proposal 3). The warehouse would then accept a short-lived token naming the app, instead of a shared key per app.

## 7. Sign-in pages that look like the service you sign in to

Today the sign-in page says "OpenEarth Identity" and "Sign in", shows the "Authenticator or recovery code" field to everyone, and has nothing of the service that sent the person there. Someone coming from Digital Service can't tell they're in the right place.

A mockup, in the shell's look (GDS 0.1.2): [docs/mockups/sign-in.html](mockups/sign-in.html), with screenshots of [sign in](mockups/sign-in-password.png), [the code step](mockups/sign-in-code.png) and [create an account](mockups/sign-in-signup.png). It is a picture of the idea, not code to copy: the pages would keep the identity service's own GDS components.

1. **The client's brand on every page of the flow.** Sign in, create an account, forgot and reset password and verify email all know which client sent the person (`client_id` in the authorize request, kept in `returnTo`). They show that client's name and mark: "Sign in to Digital Service". Clients of one service share one brand, so the shell and every DS app show Digital Service. OIDC Dynamic Client Registration already names the fields a client record would need: `client_name`, `logo_uri`, `client_uri`, `policy_uri`, `tos_uri`. OpenEarth Identity stays visible as the provider: "Accounts are kept by OpenEarth Identity", and "Secured by OpenEarth Identity" at the foot. [confirm with the brand: whether Digital Service pages name OpenEarth Identity at all]
2. **Password first, the code only when it's needed.** Today the page asks `/api/auth/2fa/status?email=` before signing in and shows the code field to everyone. Instead: email and password; when the account uses an authenticator, the server answers that a code is needed and the page shows a code step. This also lets the status endpoint go: it answers for any email without a password, so it tells anyone which addresses have an account with two-factor authentication on.
3. **One layout for every page of the flow**, the same as the service's own pages: its header, a short explanation beside the form on wide screens, and the provider line.
4. **The password rule.** Sign-up accepts 4 characters today (`src/lib/validation.ts`). NIST SP 800-63B-4 asks for at least 15 characters when the password is the only factor, and 8 when it's one of two. [confirm the rule]

**Proposed as code** on the branch `pablo/ds-sign-in` of `core-identity-service` (three commits on `develop`, no pull request; the branch's next ten commits are the admin pages and developers' own apps in proposal 5). Nothing changes for a client without a logo, and existing clients keep working.

- `feat(clients)`: `OAuthClient.logo_uri` (a migration; RFC 7591 `logo_uri`), returned by the client service and accepted by the admin API as `logoUri` (https, or http on localhost).
- `feat(login)`, the look: sign in, create an account, forgot password and check your email read the app from their own `?returnTo=`, the address back to `/oauth/authorize` for that app (the consent page reads its own `client_id`), and only for a registered app and one of its registered return addresses; it gives a name and a logo, never a right. They then show that app's logo and name at the top, "Sign in to Digital Service" as the heading and tab title, and "Secured by OpenEarth Identity" at the foot. Opened directly, they are OpenEarth Identity's own, so a page never names an app it won't send the person back to. Account security always shows OpenEarth Identity. Also: light only (GDS followed the device's dark setting), no white frame around the page, an `h1`, GDS 0.1.2's text-field radius (the service vendors GDS 0.1.0), and `?returnTo=` kept between sign in, create an account and forgot password.
- `feat(login)`, the code: email and password first; after a correct password, an account with 2FA gets `401` with `code: "second_factor_required"`, and the page asks for the authenticator code or a recovery code. The form no longer calls `/api/auth/2fa/status`; the endpoint itself stays, for Cephas to decide.
- Tests: the identity service's 29 pass (two new: the code answer and the logo). The DS demo and smoke tests pass against it.

Left out, for Cephas: the explanation beside the form on wide screens (point 3), `client_uri`, `policy_uri` and `tos_uri`, the client's brand on pages reached from an email (verify email, reset password), which would need the app in the email's link, and the password rule (point 4).

To run it locally: put `IDENTITY_BUILD_CONTEXT=https://github.com/Open-Earth-Foundation/core-identity-service.git#pablo/ds-sign-in` in `.env`, then `DS_REBUILD_IDENTITY=1 ./scripts/dev.sh`. The seed sets each client's logo (`logoUri` in `scripts/identity/clients.local.json`) only when the column exists, so `develop` keeps working.

![Sign in to Digital Service, from the branch](mockups/sign-in-branch.png)

## 8. Small things noticed

- Endpoints answer at paths with a trailing slash (`/oauth/token/`). Discovery lists them correctly, so clients that read discovery are fine; clients that hard-code paths need the slash.
- `token_endpoint_auth_methods_supported` is `none` and `client_secret_basic`. Several libraries default to `client_secret_post`; the SDK sets basic explicitly.
- The session cookie is `Secure` when `NODE_ENV=production`, which is what the local container uses. Chrome accepts Secure cookies on `http://localhost`; other browsers may not, which matters only for local demos.
- `org_ids` is always empty. Which organisations and cities a person belongs to is for the roles work (CC-1428), not for these proposals.
