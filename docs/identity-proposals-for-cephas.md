# Proposals for the identity service (for Cephas)

From building the App Shell v0 demo against `core-identity-service` develop (commit d773166, 20 December 2026). Nothing here was changed in the identity service.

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

## 6. Tokens for services (client credentials)

**Today:** no grant for one service calling another as itself (`grant_types_supported` is `authorization_code` and `refresh_token`).

**Workaround in this branch:** the Dummy app and the local data warehouse share a key, generated into `.env` (ADR 0002). Each app that hands data to the warehouse needs its own.

**Proposal:** the client credentials grant for confidential clients, with an audience per API (proposal 3). The warehouse would then accept a short-lived token naming the app, instead of a shared key per app.

## 7. Small things noticed

- Endpoints answer at paths with a trailing slash (`/oauth/token/`). Discovery lists them correctly, so clients that read discovery are fine; clients that hard-code paths need the slash.
- `token_endpoint_auth_methods_supported` is `none` and `client_secret_basic`. Several libraries default to `client_secret_post`; the SDK sets basic explicitly.
- The session cookie is `Secure` when `NODE_ENV=production`, which is what the local container uses. Chrome accepts Secure cookies on `http://localhost`; other browsers may not, which matters only for local demos.
- `org_ids` is always empty. Which organisations and cities a person belongs to is for the roles work (CC-1428), not for these proposals.
