# Proposals for the identity service (for Cephas)

From building the App Shell v0 demo against `core-identity-service` develop (20 December 2026). Nothing here was changed in the identity service: the shell works around each point today. They are listed in the order they would help.

## 1. Back-channel logout (OpenID Connect Back-Channel Logout 1.0)

**Today:** end-session ends the identity session and returns to the client's `post_logout_redirect_uri`. Other apps keep their own sessions.

**Workaround in the shell:** the shell's sign-out page loads every registered app's `/auth/frontchannel-logout` in hidden frames before calling end-session. That only works while the shell and the apps are the same site; across domains, browsers that block third-party cookies skip it.

**Proposal:** a `backchannel_logout_uri` per client. On end-session, the identity service POSTs a signed logout token (`sid`, `sub`, `events`) to each client the session signed in to. The SDK would verify it and drop the matching session.

## 2. `email_verified` in the ID token and userinfo

**Today:** the claims carry `email` and `name`, not `email_verified`. Users can sign in before verifying their email.

**Why it matters:** the shell decides who is an OEF admin by email (an allowlist, until the `oef-admin` role exists, CC-1428). Without `email_verified`, someone could register an unverified account with an allowlisted address.

**Proposal:** add `email_verified` (from `email_verified_at`) to the ID token and to userinfo. The shell would then refuse admin rights to unverified emails.

## 3. A client registration API for service owners

**Today:** clients are rows in the database. Locally, `scripts/identity/seed-local.cjs` writes them directly; elsewhere they go through the admin API by hand.

**Proposal:** a documented admin endpoint (or RFC 7591 dynamic client registration with an initial access token) to create a first-party confidential client with its redirect URIs, returning the secret once. The App Shell's "register an app" could then also register its client, in one step.

## 4. Per-API audiences

**Today:** every access token has `aud` = the identity service's public address. Any API that trusts the identity service accepts any client's token.

**Proposal:** an audience per resource (RFC 8707 `resource` parameter, or a configured audience per client). The shell API would then accept only tokens meant for it.

## 5. Small things noticed

- Endpoints answer at paths with a trailing slash (`/oauth/token/`). Discovery lists them correctly, so clients that read discovery are fine; clients that hard-code paths need the slash.
- `token_endpoint_auth_methods_supported` is `none` and `client_secret_basic`. Several libraries default to `client_secret_post`; the SDK sets basic explicitly.
- The session cookie is `Secure` when `NODE_ENV=production`, which is what the local container uses. Chrome accepts Secure cookies on `http://localhost`; other browsers may not, which matters only for local demos.
