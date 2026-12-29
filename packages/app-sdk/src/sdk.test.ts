import * as oidc from 'openid-client';
import { createDsAuth, safeReturnTo } from './auth.ts';
import { resolveConfig } from './config.ts';
import { defineDsApp } from './manifest.ts';
import { seal, unseal } from './seal.ts';
import { fetchDsViewer } from './viewer.ts';

// The identity service's side of the flow; the rest of openid-client is real.
vi.mock('openid-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('openid-client')>()),
  discovery: vi.fn(),
  authorizationCodeGrant: vi.fn(),
  refreshTokenGrant: vi.fn(),
}));

/** What discovery answers locally: plain http allowed, as on localhost. */
function identityService(metadata: oidc.ServerMetadata): oidc.Configuration {
  const configuration = new oidc.Configuration(metadata, 'ghgi-demo');
  oidc.allowInsecureRequests(configuration);
  return configuration;
}

const SECRET = 'x'.repeat(40);
const config = {
  issuer: 'http://localhost:4000/',
  clientId: 'ghgi-demo',
  clientSecret: 'secret',
  appUrl: 'http://localhost:3101/',
  cookiePrefix: 'ghgi_demo',
  sessionSecret: SECRET,
};

describe('safeReturnTo', () => {
  it.each([
    ['/home', '/home'],
    ['/apps?x=1', '/apps?x=1'],
    ['/inventory#sectors', '/inventory#sectors'],
    ['/%2F%2Fevil.test', '/%2F%2Fevil.test'],
    ['//evil.test', '/'],
    ['/\\evil.test', '/'],
    // Browsers drop tabs and newlines: these would read as //evil.test.
    ['/\t/evil.test', '/'],
    ['/\n/evil.test', '/'],
    ['/\r\n/evil.test', '/'],
    ['https://evil.test/', '/'],
    ['javascript:alert(1)', '/'],
    ['', '/'],
    [null, '/'],
  ])('%j → %s', (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected);
  });
});

describe('seal', () => {
  it('round-trips and refuses the wrong key or a changed value', async () => {
    const value = await seal({ a: 1 }, SECRET, 60);
    await expect(unseal(value, SECRET)).resolves.toMatchObject({ a: 1 });
    await expect(unseal(value, 'y'.repeat(40))).resolves.toBeNull();
    await expect(unseal(`${value.slice(0, -2)}xx`, SECRET)).resolves.toBeNull();
    await expect(unseal(undefined, SECRET)).resolves.toBeNull();
  });
});

describe('resolveConfig', () => {
  it('trims slashes and allows http only on localhost', () => {
    const resolved = resolveConfig(config);
    expect(resolved).toMatchObject({ issuer: 'http://localhost:4000', appUrl: 'http://localhost:3101', allowInsecureHttp: true });
    expect(resolveConfig({ ...config, issuer: 'https://identity.example.org' }).allowInsecureHttp).toBe(false);
  });

  it('refuses a short secret, a bad prefix and missing values', () => {
    expect(() => resolveConfig({ ...config, sessionSecret: 'short' })).toThrow(/32/);
    expect(() => resolveConfig({ ...config, cookiePrefix: 'Bad-Prefix' })).toThrow(/cookiePrefix/);
    expect(() => resolveConfig({ ...config, clientId: '' })).toThrow(/clientId/);
  });

  it('refuses addresses that are not http or https', () => {
    expect(() => resolveConfig({ ...config, issuer: 'localhost:4000' })).toThrow(/issuer must be an http/);
    expect(() => resolveConfig({ ...config, appUrl: 'ftp://localhost:3101' })).toThrow(/appUrl must be an http/);
    expect(() => resolveConfig({ ...config, internalIssuerUrl: 'identity:3000' })).toThrow(/internalIssuerUrl/);
  });
});

describe('createDsAuth', () => {
  const flowCookie = (silent: boolean) =>
    seal({ v: 'the-verifier', s: 'the-state', n: 'the-nonce', r: '/inventory', q: silent }, SECRET, 600);
  const callback = (params: Record<string, string>) => new URLSearchParams({ state: 'the-state', ...params });
  const session = {
    user: { sub: 'u1', email: 'e@example.org', name: 'E' },
    accessToken: 'at',
    accessTokenExpiresAt: Math.floor(Date.now() / 1000) + 30,
    refreshToken: 'rt',
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(oidc.discovery).mockResolvedValue(
      identityService({ issuer: 'http://localhost:4000', authorization_endpoint: 'http://localhost:4000/auth' }),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('asks with PKCE (S256), state and nonce, kept in a sealed cookie with a safe return path', async () => {
    const { url, cookies } = await createDsAuth(config).startSignIn({ returnTo: '/\t/evil.test', silent: true });
    const params = new URL(url).searchParams;
    const flow = await unseal<{ v: string; s: string; n: string; r: string; q: boolean }>(cookies[0]!.value, SECRET);
    expect(cookies[0]).toMatchObject({ name: 'ghgi_demo_oidc', options: { httpOnly: true, maxAge: 600 } });
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('code_challenge')).toBe(await oidc.calculatePKCECodeChallenge(flow!.v));
    expect(params.get('state')).toBe(flow!.s);
    expect(params.get('nonce')).toBe(flow!.n);
    expect(params.get('prompt')).toBe('none');
    expect(params.get('redirect_uri')).toBe('http://localhost:3101/auth/callback');
    expect(flow).toMatchObject({ r: '/', q: true });
  });

  it('reaches the identity service at its internal address when one is set', async () => {
    const actual = await vi.importActual<typeof import('openid-client')>('openid-client');
    vi.mocked(oidc.discovery).mockImplementation(actual.discovery);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ issuer: 'http://localhost:4000', authorization_endpoint: 'http://localhost:4000/auth' }));
    const { url } = await createDsAuth({ ...config, internalIssuerUrl: 'http://identity:3000' }).startSignIn();
    expect(String(fetchSpy.mock.calls[0]![0])).toBe('http://identity:3000/.well-known/openid-configuration');
    // The browser still goes to the public address.
    expect(url).toMatch(/^http:\/\/localhost:4000\/auth\?/);
  });

  it('refuses a callback whose state does not match', async () => {
    const auth = createDsAuth(config);
    expect(await auth.finishSignIn(new URLSearchParams({ code: 'c', state: 'other' }), undefined)).toMatchObject({
      ok: false,
      error: 'invalid_state',
    });
    expect(await auth.finishSignIn(callback({ state: 'other', code: 'c' }), await flowCookie(false))).toMatchObject({
      ok: false,
      error: 'invalid_state',
    });
    expect(oidc.authorizationCodeGrant).not.toHaveBeenCalled();
  });

  it('signs in with the code, checking the verifier, state and nonce of this browser', async () => {
    vi.mocked(oidc.authorizationCodeGrant).mockResolvedValue({
      access_token: 'at',
      refresh_token: 'rt',
      id_token: 'it',
      expires_in: 300,
      claims: () => ({ sub: 'u1', email: 'e@example.org', name: 'E' }),
    } as unknown as Awaited<ReturnType<typeof oidc.authorizationCodeGrant>>);
    const auth = createDsAuth(config);
    const result = await auth.finishSignIn(callback({ code: 'c' }), await flowCookie(false));
    expect(result).toMatchObject({
      ok: true,
      returnTo: '/inventory',
      session: { user: { sub: 'u1' }, accessToken: 'at', refreshToken: 'rt', idToken: 'it' },
    });
    // The ID token is kept for signing out.
    const kept = await auth.readSession(result.cookies.find((cookie) => cookie.name === 'ghgi_demo_session')!.value);
    expect(kept?.idToken).toBe('it');
    expect(result.cookies.map((cookie) => cookie.name)).toEqual(['ghgi_demo_oidc', 'ghgi_demo_sso_none', 'ghgi_demo_session']);
    expect(vi.mocked(oidc.authorizationCodeGrant).mock.calls[0]![2]).toMatchObject({
      pkceCodeVerifier: 'the-verifier',
      expectedState: 'the-state',
      expectedNonce: 'the-nonce',
      idTokenExpected: true,
    });
  });

  it('remembers for a minute that a silent attempt found no DS session', async () => {
    const result = await createDsAuth(config).finishSignIn(callback({ error: 'login_required' }), await flowCookie(true));
    expect(result).toMatchObject({ ok: false, error: 'login_required', silent: true, returnTo: '/inventory' });
    expect(result.cookies.map((cookie) => [cookie.name, cookie.value, cookie.options.maxAge])).toEqual([
      ['ghgi_demo_oidc', '', 0],
      ['ghgi_demo_sso_none', '1', 60],
    ]);
  });

  it('turns a failed token exchange into a failed sign-in instead of an error', async () => {
    vi.mocked(oidc.authorizationCodeGrant).mockRejectedValue(new TypeError('fetch failed'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await createDsAuth(config).finishSignIn(callback({ code: 'c' }), await flowCookie(false));
    expect(result).toMatchObject({ ok: false, error: 'token_exchange_failed', silent: false, returnTo: '/inventory' });
    expect(result.cookies.map((cookie) => cookie.name)).toEqual(['ghgi_demo_oidc']);
  });

  it('keeps a session with real-sized tokens in one cookie a browser accepts', async () => {
    // An RS256 access token or ID token from OpenEarth Identity is about 900 characters.
    const [sessionCookie] = await createDsAuth(config).sessionCookies({
      user: { sub: '9f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f', email: 'someone.with.a.long.name@example.org', name: 'Someone With A Long Name' },
      accessToken: 'a'.repeat(1200),
      accessTokenExpiresAt: Math.floor(Date.now() / 1000) + 300,
      refreshToken: 'r'.repeat(43),
      idToken: 'i'.repeat(1200),
    });
    // Browsers keep cookies up to 4096 bytes, name and attributes included.
    expect(sessionCookie!.name.length + sessionCookie!.value.length).toBeLessThan(3800);
  });

  it('builds the end-session address with the ID token as a hint, when there is one', async () => {
    vi.mocked(oidc.discovery).mockResolvedValue(
      identityService({ issuer: 'http://localhost:4000', end_session_endpoint: 'http://localhost:4000/session/end' }),
    );
    const auth = createDsAuth(config);
    const withHint = new URL(await auth.endSessionUrl('/bye', 'the-id-token'));
    expect(Object.fromEntries(withHint.searchParams)).toEqual({
      client_id: 'ghgi-demo',
      post_logout_redirect_uri: 'http://localhost:3101/bye',
      id_token_hint: 'the-id-token',
    });
    expect(new URL(await auth.endSessionUrl('/bye')).searchParams.has('id_token_hint')).toBe(false);
  });

  it('refreshes, keeping the refresh token when the identity service sends no new one', async () => {
    vi.mocked(oidc.refreshTokenGrant).mockResolvedValue({ access_token: 'at2', expires_in: 300 } as Awaited<
      ReturnType<typeof oidc.refreshTokenGrant>
    >);
    const refreshed = await createDsAuth(config).refresh(session);
    expect(refreshed?.session).toMatchObject({ accessToken: 'at2', refreshToken: 'rt', user: session.user });
    expect(refreshed?.cookies[0]?.name).toBe('ghgi_demo_session');
  });

  it('gives up on a refused refresh token quietly, and reports any other failure', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const auth = createDsAuth(config);
    vi.mocked(oidc.refreshTokenGrant).mockRejectedValueOnce(
      new oidc.ResponseBodyError('refused', { cause: { error: 'invalid_grant' }, response: new Response(null, { status: 400 }) }),
    );
    expect(await auth.refresh(session)).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    vi.mocked(oidc.refreshTokenGrant).mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await auth.refresh(session)).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    expect(await auth.refresh({ ...session, refreshToken: null })).toBeNull();
  });

  it('keeps sessions in an HttpOnly, SameSite=Lax cookie named for the app', async () => {
    const auth = createDsAuth(config);
    const [cookie] = await auth.sessionCookies({
      user: { sub: 'u1', email: 'e@example.org', name: 'E' },
      accessToken: 'at',
      accessTokenExpiresAt: Math.floor(Date.now() / 1000) + 600,
      refreshToken: 'rt',
    });
    expect(cookie).toMatchObject({ name: 'ghgi_demo_session', options: { httpOnly: true, sameSite: 'lax', secure: false } });
    const session = await auth.readSession(cookie!.value);
    expect(session).toMatchObject({ user: { sub: 'u1' }, accessToken: 'at', refreshToken: 'rt' });
    expect(auth.needsRefresh(session!)).toBe(false);
  });
});

describe('defineDsApp', () => {
  it('builds the addresses from the app URL', () => {
    const manifest = defineDsApp('http://localhost:3101/', {
      id: 'ghgi',
      name: 'Inventory',
      tagline: 't',
      stage: 'Plan',
      workstream: 'GHGI',
      ownerSquad: 'GHGI',
      status: 'live',
      version: '0.1.0',
      launch: { mode: 'link' },
      auth: { oidcClientId: 'ghgi-demo' },
    });
    expect(manifest).toMatchObject({
      manifestVersion: '0',
      entryUrl: 'http://localhost:3101/',
      healthUrl: 'http://localhost:3101/api/health',
      frontchannelLogoutUrl: 'http://localhost:3101/auth/frontchannel-logout',
    });
    expect(manifest).not.toHaveProperty('records');
  });

  it('adds the records endpoint and contract when the app hands data to the warehouse', () => {
    const manifest = defineDsApp('http://localhost:3101', {
      id: 'dummy',
      name: 'Dummy app',
      tagline: 't',
      stage: 'Other',
      workstream: 'App Shell',
      ownerSquad: 'App Shell',
      status: 'live',
      version: '0.1.0',
      launch: { mode: 'link' },
      auth: { oidcClientId: 'dummy-app' },
      recordsPath: { path: '/api/records/snapshots', contract: 'dummy-to-warehouse' },
    });
    expect(manifest.records).toEqual({
      snapshotsUrl: 'http://localhost:3101/api/records/snapshots',
      contract: 'dummy-to-warehouse',
    });
  });
});

describe('fetchDsViewer', () => {
  const session = {
    user: { sub: 'admin-sub', email: 'admin@example.org', name: 'Noor Haddad' },
    accessToken: 'token',
    accessTokenExpiresAt: 0,
    refreshToken: null,
  };
  const reply = (body: unknown, status = 200) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

  afterEach(() => vi.restoreAllMocks());

  it('is the signed-in person when the shell says no one is viewed as', async () => {
    const fetchSpy = reply({ data: { sub: 'admin-sub', viewingAs: null } });
    const viewer = await fetchDsViewer('http://localhost:3001/', session);
    expect(viewer).toEqual({ user: session.user, actor: null, readOnly: false, viewEndsAt: null });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://localhost:3001/me');
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer token');
  });

  it('is the person viewed as, read only, with the admin as actor', async () => {
    reply({ data: { viewingAs: { sub: 'elena', email: 'elena@example.org', name: 'Elena', endsAt: '2026-12-20T20:00:00Z' } } });
    const viewer = await fetchDsViewer('http://localhost:3001', session);
    expect(viewer).toEqual({
      user: { sub: 'elena', email: 'elena@example.org', name: 'Elena' },
      actor: session.user,
      readOnly: true,
      viewEndsAt: '2026-12-20T20:00:00Z',
    });
  });

  it('falls back to the signed-in person when the shell refuses or is away', async () => {
    reply({}, 401);
    expect((await fetchDsViewer('http://localhost:3001', session)).readOnly).toBe(false);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('down'));
    expect((await fetchDsViewer('http://localhost:3001', session)).user).toEqual(session.user);
    expect((await fetchDsViewer(undefined, session)).actor).toBeNull();
  });
});
