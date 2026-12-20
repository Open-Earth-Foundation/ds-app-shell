import * as oidc from 'openid-client';
import { type DsAuthConfig, resolveConfig } from './config.js';
import { seal, unseal } from './seal.js';

/** The signed-in person, as every DS app sees them. */
export interface DsUser {
  /** Identity user id (OIDC `sub`): the same UUID in every DS app. */
  sub: string;
  email: string | null;
  name: string | null;
}

export interface DsSession {
  user: DsUser;
  /** For calling DS APIs as the user (Bearer). Never sent to the browser. */
  accessToken: string;
  /** Epoch seconds. */
  accessTokenExpiresAt: number;
  refreshToken: string | null;
}

export interface DsCookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax';
  path: string;
  maxAge: number;
}

/** A cookie for the framework to set (maxAge 0 deletes it). */
export interface DsCookie {
  name: string;
  value: string;
  options: DsCookieOptions;
}

export type SignInResult =
  | { ok: true; returnTo: string; session: DsSession; cookies: DsCookie[] }
  | {
      ok: false;
      /** OAuth error, e.g. login_required after a silent attempt with no DS session. */
      error: string;
      silent: boolean;
      returnTo: string;
      cookies: DsCookie[];
    };

interface FlowState {
  v: string; // PKCE code verifier
  s: string; // state
  n: string; // nonce
  r: string; // where to go afterwards
  q: boolean; // silent (prompt=none)
}

interface SessionState {
  u: { s: string; e: string | null; n: string | null };
  at: string;
  ate: number;
  rt: string | null;
}

const FLOW_MAX_AGE = 10 * 60;
const SSO_NONE_MAX_AGE = 60;

/** A path on this app only: no scheme, no host, no `//` (open redirects). */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  return value;
}

/**
 * Sign in with DS for one app: OpenID Connect authorization code flow with
 * PKCE (S256), state and nonce, against the identity service
 * (core-identity-service). Framework-agnostic: it returns URLs and cookies,
 * and `@open-earth-foundation/ds-app-sdk/next` wires them into Next.js.
 */
export function createDsAuth(input: DsAuthConfig) {
  const config = resolveConfig(input);
  const names = {
    session: `${config.cookiePrefix}_session`,
    flow: `${config.cookiePrefix}_oidc`,
    ssoNone: `${config.cookiePrefix}_sso_none`,
  };
  const secure = config.appUrl.startsWith('https://');
  const redirectUri = `${config.appUrl}${config.callbackPath}`;
  const cookie = (name: string, value: string, maxAge: number): DsCookie => ({
    name,
    value,
    options: { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge },
  });

  // Requests for the public issuer go to the internal address when one is set.
  const publicOrigin = new URL(config.issuer).origin;
  const internalOrigin = config.internalIssuerUrl ? new URL(config.internalIssuerUrl).origin : null;
  const fetchViaInternal: oidc.CustomFetch = (url, options) => {
    const target = internalOrigin && url.startsWith(publicOrigin) ? `${internalOrigin}${url.slice(publicOrigin.length)}` : url;
    return fetch(target, options as RequestInit);
  };

  let discovered: Promise<oidc.Configuration> | null = null;
  function server(): Promise<oidc.Configuration> {
    discovered ??= oidc
      .discovery(
        new URL(config.issuer),
        config.clientId,
        undefined,
        // The identity service accepts client_secret_basic or none (public clients).
        config.clientSecret ? oidc.ClientSecretBasic(config.clientSecret) : oidc.None(),
        {
          [oidc.customFetch]: fetchViaInternal,
          execute: config.allowInsecureHttp ? [oidc.allowInsecureRequests] : [],
          timeout: 10,
        },
      )
      .then((configuration) => {
        configuration[oidc.customFetch] = fetchViaInternal;
        return configuration;
      })
      .catch((error: unknown) => {
        discovered = null; // try again on the next request
        throw error;
      });
    return discovered;
  }

  async function sessionCookie(session: DsSession): Promise<DsCookie> {
    const state: SessionState = {
      u: { s: session.user.sub, e: session.user.email, n: session.user.name },
      at: session.accessToken,
      ate: session.accessTokenExpiresAt,
      rt: session.refreshToken,
    };
    return cookie(names.session, await seal({ ...state }, config.sessionSecret, config.sessionMaxAge), config.sessionMaxAge);
  }

  return {
    config,
    names,

    /**
     * Starts signing in: the URL to send the browser to, and a short-lived
     * cookie that holds the PKCE verifier, state and nonce.
     * `silent` asks with prompt=none: it succeeds when the person already has
     * a DS session (they signed in on the shell), and fails with
     * login_required otherwise, without showing a page.
     */
    async startSignIn(options: { returnTo?: string; silent?: boolean } = {}): Promise<{ url: string; cookies: DsCookie[] }> {
      const verifier = oidc.randomPKCECodeVerifier();
      const flow: FlowState = {
        v: verifier,
        s: oidc.randomState(),
        n: oidc.randomNonce(),
        r: safeReturnTo(options.returnTo),
        q: Boolean(options.silent),
      };
      const parameters: Record<string, string> = {
        redirect_uri: redirectUri,
        scope: config.scope,
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
        state: flow.s,
        nonce: flow.n,
      };
      if (flow.q) parameters.prompt = 'none';
      const url = oidc.buildAuthorizationUrl(await server(), parameters);
      return {
        url: url.href,
        cookies: [cookie(names.flow, await seal({ ...flow }, config.sessionSecret, FLOW_MAX_AGE), FLOW_MAX_AGE)],
      };
    },

    /** Handles the callback: checks state, PKCE and the ID token, and creates the session. */
    async finishSignIn(callbackParams: URLSearchParams, flowCookie: string | undefined): Promise<SignInResult> {
      const flow = await unseal<FlowState>(flowCookie, config.sessionSecret);
      const clearFlow = cookie(names.flow, '', 0);
      if (!flow || callbackParams.get('state') !== flow.s) {
        return { ok: false, error: 'invalid_state', silent: false, returnTo: '/', cookies: [clearFlow] };
      }

      const error = callbackParams.get('error');
      if (error) {
        // After a failed silent attempt, remember it for a minute so the app
        // shows its sign-in page instead of trying again in a loop.
        const cookies = flow.q ? [clearFlow, cookie(names.ssoNone, '1', SSO_NONE_MAX_AGE)] : [clearFlow];
        return { ok: false, error, silent: flow.q, returnTo: flow.r, cookies };
      }

      const configuration = await server();
      const currentUrl = new URL(redirectUri);
      callbackParams.forEach((value, key) => currentUrl.searchParams.set(key, value));
      const tokens = await oidc.authorizationCodeGrant(
        configuration,
        currentUrl,
        { pkceCodeVerifier: flow.v, expectedState: flow.s, expectedNonce: flow.n, idTokenExpected: true },
        { redirect_uri: redirectUri },
      );

      const claims = tokens.claims();
      if (!claims) throw new Error('The identity service sent no ID token.');
      const session: DsSession = {
        user: {
          sub: claims.sub,
          email: typeof claims.email === 'string' ? claims.email : null,
          name: typeof claims.name === 'string' ? claims.name : null,
        },
        accessToken: tokens.access_token,
        accessTokenExpiresAt: Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 300),
        refreshToken: tokens.refresh_token ?? null,
      };
      return {
        ok: true,
        returnTo: flow.r,
        session,
        cookies: [clearFlow, cookie(names.ssoNone, '', 0), await sessionCookie(session)],
      };
    },

    /** The session in this app's cookie, or null. Does not refresh. */
    async readSession(value: string | undefined): Promise<DsSession | null> {
      const state = await unseal<SessionState>(value, config.sessionSecret);
      if (!state?.u?.s || !state.at) return null;
      return {
        user: { sub: state.u.s, email: state.u.e, name: state.u.n },
        accessToken: state.at,
        accessTokenExpiresAt: state.ate,
        refreshToken: state.rt,
      };
    },

    /** True when the access token expires within `skewSeconds`. */
    needsRefresh(session: DsSession, skewSeconds = 60): boolean {
      return session.accessTokenExpiresAt - skewSeconds <= Math.floor(Date.now() / 1000);
    },

    /**
     * A new access token from the refresh token (the identity service rotates
     * refresh tokens: the old one stops working). Null when it can't: the
     * person signs in again, silently if their DS session is still there.
     */
    async refresh(session: DsSession): Promise<{ session: DsSession; cookies: DsCookie[] } | null> {
      if (!session.refreshToken) return null;
      try {
        const tokens = await oidc.refreshTokenGrant(await server(), session.refreshToken);
        const next: DsSession = {
          user: session.user,
          accessToken: tokens.access_token,
          accessTokenExpiresAt: Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 300),
          refreshToken: tokens.refresh_token ?? session.refreshToken,
        };
        return { session: next, cookies: [await sessionCookie(next)] };
      } catch {
        return null;
      }
    },

    /** The cookie that holds a session. For tests and the DEV-ONLY fixed user. */
    async sessionCookies(session: DsSession): Promise<DsCookie[]> {
      return [await sessionCookie(session)];
    },

    /** Cookies that end this app's session. */
    signOutCookies(): DsCookie[] {
      return [cookie(names.session, '', 0), cookie(names.flow, '', 0)];
    },

    /**
     * The identity service's end-session URL: it ends the DS session and sends
     * the browser to `postLogoutPath` on this app, which must be a registered
     * redirect URI of this client (the app's home, "/", is registered).
     */
    async endSessionUrl(postLogoutPath = '/'): Promise<string> {
      return oidc
        .buildEndSessionUrl(await server(), {
          client_id: config.clientId,
          post_logout_redirect_uri: `${config.appUrl}${safeReturnTo(postLogoutPath)}`,
        })
        .href;
    },
  };
}

export type DsAuth = ReturnType<typeof createDsAuth>;
