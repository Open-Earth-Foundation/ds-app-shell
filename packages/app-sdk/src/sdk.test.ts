import { createDsAuth, safeReturnTo } from './auth.js';
import { resolveConfig } from './config.js';
import { defineDsApp } from './manifest.js';
import { seal, unseal } from './seal.js';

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
  });
});
