import { NextRequest } from 'next/server';
import * as oidc from 'openid-client';
import { createDsAuth } from './auth.ts';
import { createDsNext } from './next.ts';

// Stands in for Next's prerender bailout: cookies() is where a page turns dynamic.
const DYNAMIC = new Error('cookies() during prerender');
vi.mock('next/headers', () => ({ cookies: vi.fn(async () => Promise.reject(DYNAMIC)) }));

// The identity service's side of the flow; the rest of openid-client is real.
vi.mock('openid-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('openid-client')>()),
  discovery: vi.fn(),
  refreshTokenGrant: vi.fn(),
}));

const auth = {
  issuer: 'http://localhost:4000',
  clientId: 'ghgi-demo',
  clientSecret: 'secret',
  appUrl: 'http://localhost:3101',
  cookiePrefix: 'ghgi_demo',
  sessionSecret: 'x'.repeat(40),
};

function request(path: string, cookies: Record<string, string> = {}): NextRequest {
  const cookie = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');
  return new NextRequest(`http://localhost:3101${path}`, { headers: cookie ? { cookie } : {} });
}

/** What discovery answers locally: plain http allowed, as on localhost. */
function identityService(metadata: oidc.ServerMetadata): oidc.Configuration {
  const configuration = new oidc.Configuration(metadata, 'ghgi-demo');
  oidc.allowInsecureRequests(configuration);
  return configuration;
}

const action = (name: string) => ({ params: Promise.resolve({ action: name }) });
const setCookie = (response: Response, name: string) =>
  response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${name}=`));
const identityDown = () => vi.mocked(oidc.discovery).mockRejectedValue(new TypeError('fetch failed'));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('createDsNext', () => {
  it('lets `next build` prerender without the DS_* variables', async () => {
    const ds = createDsNext({ auth: { issuer: '', clientId: '', appUrl: '', cookiePrefix: '', sessionSecret: '' } });
    await expect(ds.getSession()).rejects.toBe(DYNAMIC);
    await expect(ds.silentSignInFailed()).rejects.toBe(DYNAMIC);
  });
});

describe('proxy', () => {
  const ds = createDsNext({ auth });
  const sessionCookie = async (expiresIn: number) => {
    const [cookie] = await ds.auth().sessionCookies({
      user: { sub: 'u1', email: null, name: null },
      accessToken: 'at',
      accessTokenExpiresAt: Math.floor(Date.now() / 1000) + expiresIn,
      refreshToken: 'rt',
    });
    return cookie!.value;
  };
  const passesThrough = (response: Response) => response.headers.get('x-middleware-next') === '1';

  it('starts silent sign-in on a protected page without a session, coming back to the same page', async () => {
    const response = await ds.proxy(request('/inventory?tab=sources'));
    const location = new URL(response.headers.get('location')!);
    expect(`${location.origin}${location.pathname}`).toBe('http://localhost:3101/auth/login');
    expect(location.searchParams.get('silent')).toBe('1');
    expect(location.searchParams.get('returnTo')).toBe('/inventory?tab=sources');
  });

  it('lets the page offer "Sign in" after a silent attempt failed, and leaves public paths alone', async () => {
    expect(passesThrough(await ds.proxy(request('/', { ghgi_demo_sso_none: '1' })))).toBe(true);
    expect(passesThrough(await ds.proxy(request('/api/health')))).toBe(true);
    expect(passesThrough(await ds.proxy(request('/.well-known/ds-app.json')))).toBe(true);
  });

  it('keeps a session whose refresh failed while its access token still works', async () => {
    vi.mocked(oidc.discovery).mockResolvedValue({} as oidc.Configuration);
    vi.mocked(oidc.refreshTokenGrant).mockRejectedValue(
      new oidc.ResponseBodyError('refused', { cause: { error: 'invalid_grant' }, response: new Response(null, { status: 400 }) }),
    );
    const response = await ds.proxy(request('/', { ghgi_demo_session: await sessionCookie(30) }));
    expect(passesThrough(response)).toBe(true);
    expect(setCookie(response, 'ghgi_demo_session')).toBeUndefined();
  });

  it('signs out a session that expired and can’t be refreshed', async () => {
    identityDown();
    const response = await ds.proxy(request('/', { ghgi_demo_session: await sessionCookie(-10) }));
    expect(setCookie(response, 'ghgi_demo_session')).toMatch(/^ghgi_demo_session=;.*Max-Age=0/);
    expect(new URL(response.headers.get('location')!).pathname).toBe('/auth/login');
  });
});

describe('routeHandler', () => {
  it('goes back to the page, which offers "Sign in", when a silent attempt can’t reach the identity service', async () => {
    identityDown();
    const ds = createDsNext({ auth });
    const response = await ds.routeHandler(request('/auth/login?silent=1&returnTo=%2Finventory'), action('login'));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('http://localhost:3101/inventory');
    expect(setCookie(response, 'ghgi_demo_sso_none')).toMatch(/^ghgi_demo_sso_none=1;/);
  });

  it('says signing in didn’t work when "Sign in" can’t reach the identity service', async () => {
    identityDown();
    const ds = createDsNext({ auth });
    const response = await ds.routeHandler(request('/auth/login?returnTo=%2F'), action('login'));
    expect(response.headers.get('location')).toBe('http://localhost:3101/?signin=failed');
  });

  it('never goes back to another site', async () => {
    identityDown();
    const ds = createDsNext({ auth });
    const response = await ds.routeHandler(request('/auth/login?silent=1&returnTo=%2F%09%2Fevil.test'), action('login'));
    expect(response.headers.get('location')).toBe('http://localhost:3101/');
  });

  it('sends an app’s "Sign out" to the shell, which signs the person out of everything', async () => {
    const ds = createDsNext({ auth, shellUrl: 'http://localhost:3000/' });
    const response = await ds.routeHandler(request('/auth/logout'), action('logout'));
    expect(response.headers.get('location')).toBe('http://localhost:3000/auth/logout');
    expect(setCookie(response, 'ghgi_demo_session')).toMatch(/Max-Age=0/);
  });

  it('signs the shell out of every app, then ends the DS session', async () => {
    vi.mocked(oidc.discovery).mockResolvedValue(
      identityService({ issuer: 'http://localhost:4000', end_session_endpoint: 'http://localhost:4000/session/end' }),
    );
    const shell = createDsNext({ auth, frontchannelLogoutUrls: async () => ['http://localhost:3101/auth/frontchannel-logout'] });
    const response = await shell.routeHandler(request('/auth/logout'), action('logout'));
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('<h1>Signing you out of Digital Service</h1>');
    expect(html).toContain('<iframe src="http://localhost:3101/auth/frontchannel-logout"');
    expect(html).toMatch(/http-equiv="refresh" content="2;url=http:\/\/localhost:4000\/session\/end\?client_id=ghgi-demo&amp;post_logout_redirect_uri=/);
  });

  it('sends the ID token from the sign-in, so OpenEarth Identity knows the person asked', async () => {
    vi.mocked(oidc.discovery).mockResolvedValue(
      identityService({ issuer: 'http://localhost:4000', end_session_endpoint: 'http://localhost:4000/session/end' }),
    );
    const [sessionCookie] = await createDsAuth(auth).sessionCookies({
      user: { sub: 'u1', email: null, name: null },
      accessToken: 'at',
      accessTokenExpiresAt: Math.floor(Date.now() / 1000) + 300,
      refreshToken: 'rt',
      idToken: 'the-id-token',
    });
    const app = createDsNext({ auth });
    const response = await app.routeHandler(
      request('/auth/logout', { [sessionCookie!.name]: sessionCookie!.value }),
      action('logout'),
    );
    const location = new URL(response.headers.get('location')!);
    expect(location.origin + location.pathname).toBe('http://localhost:4000/session/end');
    expect(location.searchParams.get('id_token_hint')).toBe('the-id-token');
    expect(location.searchParams.get('client_id')).toBe('ghgi-demo');
    expect(setCookie(response, 'ghgi_demo_session')).toMatch(/Max-Age=0/);

    // Without a session there is nothing to show: OpenEarth Identity asks the person.
    const signedOut = await app.routeHandler(request('/auth/logout'), action('logout'));
    expect(new URL(signedOut.headers.get('location')!).searchParams.has('id_token_hint')).toBe(false);
  });

  it('says so when the DS session can’t be ended, after signing out of every app', async () => {
    identityDown();
    const shell = createDsNext({ auth, frontchannelLogoutUrls: async () => ['http://localhost:3101/auth/frontchannel-logout'] });
    const response = await shell.routeHandler(request('/auth/logout'), action('logout'));
    const html = await response.text();
    expect(response.status).toBe(503);
    expect(html).toContain('Signing out didn’t finish');
    expect(html).toContain('<iframe src="http://localhost:3101/auth/frontchannel-logout"');
    expect(html).not.toContain('http-equiv="refresh"');
    expect(setCookie(response, 'ghgi_demo_session')).toMatch(/Max-Age=0/);
  });
});
