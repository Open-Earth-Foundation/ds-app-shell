/** How one Digital Service app signs in with DS. */
export interface DsAuthConfig {
  /**
   * The identity service's public address, the `iss` of its tokens, e.g.
   * http://localhost:4000 locally or https://identity.openearth.dev.
   */
  issuer: string;
  /**
   * Where this server reaches the identity service, when that differs from the
   * public address (inside Docker, for example). Requests for the issuer's
   * origin are sent here; tokens are still checked against `issuer`.
   */
  internalIssuerUrl?: string;
  /** This app's OAuth client id. Every DS app is its own client. */
  clientId: string;
  /** This app's client secret. Leave out for a public client (PKCE only). */
  clientSecret?: string;
  /** This app's public base URL, e.g. http://localhost:3101. */
  appUrl: string;
  /**
   * Prefix of this app's cookie names, e.g. "ghgi_demo". On localhost every
   * app shares one cookie jar (ports don't separate cookies), so each app
   * must use its own prefix.
   */
  cookiePrefix: string;
  /** Random secret, 32 characters or more, that encrypts this app's cookies. */
  sessionSecret: string;
  /** OAuth scopes. Default "openid read", as CityCatalyst asks for. */
  scope?: string;
  /** Path of the callback route. Default /auth/callback. */
  callbackPath?: string;
  /** Session lifetime in seconds, refreshed while used. Default 8 hours. */
  sessionMaxAge?: number;
  /**
   * Allow plain http to the identity service. Default: only when the issuer
   * is on localhost or 127.0.0.1.
   */
  allowInsecureHttp?: boolean;
}

export interface ResolvedDsAuthConfig extends Required<Omit<DsAuthConfig, 'internalIssuerUrl' | 'clientSecret'>> {
  internalIssuerUrl?: string;
  clientSecret?: string;
}

function httpUrl(key: keyof DsAuthConfig, value: string): URL {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    throw new Error(`DS app SDK: ${key} must be an http:// or https:// address, not "${value}".`);
  }
  return url;
}

export function resolveConfig(config: DsAuthConfig): ResolvedDsAuthConfig {
  const missing = (['issuer', 'clientId', 'appUrl', 'cookiePrefix', 'sessionSecret'] as const).filter(
    (key) => !config[key],
  );
  if (missing.length > 0) {
    throw new Error(`DS app SDK: missing ${missing.join(', ')}.`);
  }
  if (config.sessionSecret.length < 32) {
    throw new Error('DS app SDK: sessionSecret must be 32 characters or more.');
  }
  if (!/^[a-z][a-z0-9_]*$/.test(config.cookiePrefix)) {
    throw new Error('DS app SDK: cookiePrefix must be lower-case letters, digits and underscores.');
  }
  httpUrl('appUrl', config.appUrl);
  if (config.internalIssuerUrl) httpUrl('internalIssuerUrl', config.internalIssuerUrl);
  const issuer = config.issuer.replace(/\/+$/, '');
  const host = httpUrl('issuer', issuer).hostname;
  return {
    ...config,
    issuer,
    appUrl: config.appUrl.replace(/\/+$/, ''),
    scope: config.scope ?? 'openid read',
    callbackPath: config.callbackPath ?? '/auth/callback',
    sessionMaxAge: config.sessionMaxAge ?? 8 * 60 * 60,
    allowInsecureHttp: config.allowInsecureHttp ?? (host === 'localhost' || host === '127.0.0.1'),
  };
}

/** Reads the usual DS_* variables, so every app configures the same way. */
export function dsAuthConfigFromEnv(env: Record<string, string | undefined> = process.env): DsAuthConfig {
  return {
    issuer: env.DS_OIDC_ISSUER ?? '',
    internalIssuerUrl: env.DS_OIDC_INTERNAL_URL || undefined,
    clientId: env.DS_OIDC_CLIENT_ID ?? '',
    clientSecret: env.DS_OIDC_CLIENT_SECRET || undefined,
    appUrl: env.DS_APP_URL ?? '',
    cookiePrefix: env.DS_COOKIE_PREFIX ?? '',
    sessionSecret: env.DS_SESSION_SECRET ?? '',
  };
}
