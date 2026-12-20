import { createDsAuth, safeReturnTo } from './auth.js';
import { resolveConfig } from './config.js';
import { defineDsApp } from './manifest.js';
import { seal, unseal } from './seal.js';
import { dsThemeScript } from './theme.js';
import { fetchDsViewer } from './viewer.js';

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
    ['//evil.test', '/'],
    ['/\\evil.test', '/'],
    ['https://evil.test/', '/'],
    ['javascript:alert(1)', '/'],
    [null, '/'],
  ])('%s → %s', (input, expected) => {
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
});

describe('createDsAuth', () => {
  it('refuses a callback whose state does not match', async () => {
    const auth = createDsAuth(config);
    const result = await auth.finishSignIn(new URLSearchParams({ code: 'c', state: 'other' }), undefined);
    expect(result).toMatchObject({ ok: false, error: 'invalid_state' });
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

describe('dsThemeScript', () => {
  const run = (cookie: string) => {
    const attributes: Record<string, string> = {};
    const document = { cookie, documentElement: { setAttribute: (name: string, value: string) => (attributes[name] = value) } };
    new Function('document', dsThemeScript)(document);
    return attributes['data-theme'];
  };

  it('applies the light or dark choice from the cookie', () => {
    expect(run('a=1; ds_theme=dark; b=2')).toBe('dark');
    expect(run('ds_theme=light')).toBe('light');
  });

  it('leaves the page to follow the device without a valid choice', () => {
    expect(run('a=1')).toBeUndefined();
    expect(run('ds_theme=blue')).toBeUndefined();
    expect(run('ds_theme=darker')).toBeUndefined();
  });
});

describe('fetchDsViewer', () => {
  const session = {
    user: { sub: 'admin-sub', email: 'admin@example.org', name: 'OEF Admin' },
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
