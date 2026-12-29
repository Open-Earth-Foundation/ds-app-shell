/**
 * Sign in with DS for Next.js (App Router, 16+). Four route handlers, a
 * session reader for server components, and a proxy step that refreshes the
 * access token and starts silent sign-in.
 *
 *   // lib/ds.ts
 *   export const ds = createDsNext();            // reads the DS_* variables
 *   // app/auth/[action]/route.ts
 *   export const GET = ds.routeHandler; export const POST = ds.routeHandler;
 *   // proxy.ts
 *   export default (request: NextRequest) => ds.proxy(request);
 *   // any server component
 *   const session = await ds.getSession();
 */
import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import { createDsAuth, type DsAuth, type DsCookie, type DsSession, safeReturnTo } from './auth.ts';
import { type DsAuthConfig, dsAuthConfigFromEnv } from './config.ts';
import type { DsAppManifest } from './manifest.ts';
import { type DsViewer, fetchDsViewer } from './viewer.ts';
import { cache } from 'react';

export interface DsNextOptions {
  /** Defaults to the DS_* environment variables (see dsAuthConfigFromEnv). */
  auth?: DsAuthConfig;
  /**
   * Where "Sign out" goes. For an app: the shell's address (DS_SHELL_URL),
   * whose /auth/logout signs the person out of every app and of DS. Without
   * it, the app ends the DS session itself.
   */
  shellUrl?: string;
  /**
   * The shell API (DS_SHELL_API_URL by default), asked by getViewer() whether
   * an OEF admin is viewing as someone.
   */
  shellApiUrl?: string;
  /**
   * For the shell only: the front-channel logout addresses of the apps, which
   * the sign-out page loads so each app forgets its session too.
   */
  frontchannelLogoutUrls?: () => Promise<string[]>;
  /** Where to go after signing out. Default "/". */
  afterSignOutPath?: string;
  /** Text on the sign-out page. Default "Signing you out of Digital Service". */
  signingOutText?: string;
}

export interface DsProxyOptions {
  /**
   * Paths that need a session. Default: every path except /auth/*,
   * /.well-known/*, /api/health and Next's own files.
   */
  isProtected?: (pathname: string) => boolean;
  /**
   * What to do on a protected path without a session.
   * - "silent" (default, for apps): try silent sign-in once (prompt=none);
   *   if the person has no DS session, let the page render, so it can offer
   *   "Sign in".
   * - a path (for the shell): redirect there, e.g. "/" for the landing page.
   */
  whenSignedOut?: 'silent' | string;
}

/**
 * DEV ONLY: with DS_DEV_FAKE_LOGIN=true (never in production), "Sign in"
 * signs in a fixed test user without the identity service. The shell API
 * accepts its token when its own DS_DEV_FAKE_LOGIN is on. A fallback for
 * when the identity service can't run locally.
 */
export const DEV_FAKE_USER = {
  sub: '00000000-0000-4000-8000-000000000001',
  name: 'Dev User (DEV ONLY)',
  token: 'dev-fake-user',
} as const;

function devFakeLogin(): boolean {
  const on = process.env.DS_DEV_FAKE_LOGIN === 'true';
  if (on && process.env.NODE_ENV === 'production') throw new Error('DS_DEV_FAKE_LOGIN must not be set in production.');
  return on;
}

const PUBLIC_PREFIXES = ['/auth/', '/.well-known/', '/api/health', '/_next/', '/favicon'];

const defaultIsProtected = (pathname: string) => !PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));

function applyCookies(response: NextResponse, list: DsCookie[]): NextResponse {
  for (const { name, value, options } of list) response.cookies.set(name, value, options);
  return response;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function htmlResponse(body: string, status = 200): NextResponse {
  return new NextResponse(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export function createDsNext(options: DsNextOptions = {}) {
  let instance: DsAuth | null = null;
  // Created on first use, so `next build` doesn't need the variables.
  const auth = (): DsAuth => (instance ??= createDsAuth(options.auth ?? dsAuthConfigFromEnv()));
  const shellUrl = options.shellUrl?.replace(/\/+$/, '');
  const afterSignOutPath = options.afterSignOutPath ?? '/';

  async function login(request: NextRequest): Promise<NextResponse> {
    const a = auth();
    const params = request.nextUrl.searchParams;
    const returnTo = safeReturnTo(params.get('returnTo'));
    const back = new URL(returnTo, a.config.appUrl);
    const silent = params.get('silent') === '1';
    if (devFakeLogin()) {
      const session: DsSession = {
        user: { sub: DEV_FAKE_USER.sub, email: process.env.DS_DEV_FAKE_EMAIL ?? 'dev.user@example.org', name: DEV_FAKE_USER.name },
        accessToken: DEV_FAKE_USER.token,
        accessTokenExpiresAt: Math.floor(Date.now() / 1000) + a.config.sessionMaxAge,
        refreshToken: null,
      };
      return applyCookies(NextResponse.redirect(back, 303), await a.sessionCookies(session));
    }
    try {
      const { url, cookies: set } = await a.startSignIn({ returnTo, silent });
      return applyCookies(NextResponse.redirect(url, 303), set);
    } catch (error) {
      // The identity service can't be reached. A silent attempt goes back to
      // the page, which offers "Sign in"; a click on "Sign in" says it didn't work.
      console.error('DS app SDK: the identity service could not be reached to sign in.', error);
      if (silent) return applyCookies(NextResponse.redirect(back, 303), a.silentSignInFailedCookies());
      const target = new URL('/', a.config.appUrl);
      target.searchParams.set('signin', 'failed');
      return NextResponse.redirect(target, 303);
    }
  }

  async function callback(request: NextRequest): Promise<NextResponse> {
    const a = auth();
    const result = await a.finishSignIn(request.nextUrl.searchParams, request.cookies.get(a.names.flow)?.value);
    const appUrl = a.config.appUrl;
    if (result.ok) return applyCookies(NextResponse.redirect(new URL(result.returnTo, appUrl), 303), result.cookies);
    if (result.silent) {
      // No DS session: back to the page, which offers "Sign in".
      return applyCookies(NextResponse.redirect(new URL(result.returnTo, appUrl), 303), result.cookies);
    }
    const target = new URL('/', appUrl);
    target.searchParams.set('signin', result.error === 'access_denied' ? 'cancelled' : 'failed');
    return applyCookies(NextResponse.redirect(target, 303), result.cookies);
  }

  async function logout(request: NextRequest): Promise<NextResponse> {
    const a = auth();
    const cleared = a.signOutCookies();
    if (shellUrl && !options.frontchannelLogoutUrls) {
      // An app: the shell signs the person out of everything.
      return applyCookies(NextResponse.redirect(`${shellUrl}/auth/logout`, 303), cleared);
    }
    const frames = options.frontchannelLogoutUrls
      ? await options.frontchannelLogoutUrls().catch((error: unknown) => {
          console.warn('DS app SDK: the apps to sign out of could not be listed.', error);
          return [];
        })
      : [];
    let endSession = new URL(afterSignOutPath, a.config.appUrl).href;
    if (!devFakeLogin()) {
      try {
        // The ID token shows OpenEarth Identity that the person asked.
        const session = await a.readSession(request.cookies.get(a.names.session)?.value);
        endSession = await a.endSessionUrl(afterSignOutPath, session?.idToken);
      } catch (error) {
        // The DS session can't be ended now. Say so instead of looking signed
        // out: the next visit to an app would sign the person in again.
        console.error('DS app SDK: the identity service could not be reached to end the DS session.', error);
        const page = signingOutPage({
          title: 'Signing out didn’t finish',
          message: 'Digital Service couldn’t end your sign-in just now, so you may still be signed in. Try again in a moment.',
          link: { href: '/auth/logout', label: 'Try again' },
          frames,
        });
        return applyCookies(htmlResponse(page, 503), cleared);
      }
    }
    if (frames.length === 0) return applyCookies(NextResponse.redirect(endSession, 303), cleared);
    // The shell: load each app's front-channel logout in a hidden frame, then
    // end the DS session. No script needed: the page moves on by itself.
    const page = signingOutPage({
      title: options.signingOutText ?? 'Signing you out of Digital Service',
      message: 'And out of every Digital Service app. This takes a moment.',
      link: { href: endSession, label: 'Continue' },
      moveOnTo: endSession,
      frames,
    });
    return applyCookies(htmlResponse(page), cleared);
  }

  /** Loaded in a hidden frame by the shell's sign-out page: forget this app's session. */
  function frontchannelLogout(): NextResponse {
    return applyCookies(htmlResponse('<!doctype html><title>Signed out</title>'), auth().signOutCookies());
  }

  /**
   * One handler for app/auth/[action]/route.ts: login, callback, logout,
   * frontchannel-logout. Export it as GET and POST.
   */
  async function routeHandler(request: NextRequest, context: { params: Promise<{ action: string }> }): Promise<Response> {
    const { action } = await context.params;
    switch (action) {
      case 'login':
        return login(request);
      case 'callback':
        return callback(request);
      case 'logout':
        return logout(request);
      case 'frontchannel-logout':
        return frontchannelLogout();
      default:
        return new NextResponse('Not found', { status: 404 });
    }
  }

  /** The session for a server component, route handler or server action. Null when signed out. */
  async function getSession(): Promise<DsSession | null> {
    // Cookies first: while `next build` prerenders, this is where the page
    // turns dynamic, before the DS_* variables (absent at build time) are read.
    const jar = await cookies();
    const a = auth();
    const session = await a.readSession(jar.get(a.names.session)?.value);
    // The proxy refreshes before this runs; an expired token here means it couldn't.
    if (!session || a.needsRefresh(session, 0)) return null;
    return session;
  }

  /**
   * Who the page is for: the signed-in person, or, while an OEF admin views
   * as someone, that someone (read only). Null when signed out. Asked once
   * per request.
   */
  const getViewer = cache(async (): Promise<DsViewer | null> => {
    const session = await getSession();
    if (!session) return null;
    return fetchDsViewer(options.shellApiUrl ?? process.env.DS_SHELL_API_URL, session);
  });

  /** Where "Stop viewing" goes: the shell, which ends the view and shows its home. */
  const stopViewingUrl = `${shellUrl ?? ''}/view-as/stop`;

  /** True when a silent sign-in failed in the last minute: show "Sign in" instead of trying again. */
  async function silentSignInFailed(): Promise<boolean> {
    const jar = await cookies();
    return jar.has(auth().names.ssoNone);
  }

  /**
   * Call from proxy.ts. Refreshes an access token that is about to expire,
   * and on protected paths without a session, starts silent sign-in or
   * redirects (see DsProxyOptions).
   */
  async function proxy(request: NextRequest, proxyOptions: DsProxyOptions = {}): Promise<NextResponse> {
    const a = auth();
    const { pathname, search } = request.nextUrl;
    const isProtected = (proxyOptions.isProtected ?? defaultIsProtected)(pathname);
    let session = await a.readSession(request.cookies.get(a.names.session)?.value);
    const set: DsCookie[] = [];

    if (session && a.needsRefresh(session)) {
      const refreshed = await a.refresh(session);
      if (refreshed) {
        session = refreshed.session;
        set.push(...refreshed.cookies);
      } else if (a.needsRefresh(session, 0)) {
        session = null;
        set.push(...a.signOutCookies());
      }
      // Otherwise the access token still works for a little while, so the
      // session stays. Refresh tokens rotate: a request running alongside may
      // have just used this one and set the new session cookie, which
      // signing out here would delete. Or the identity service is briefly away.
    }

    if (!session && isProtected && request.method === 'GET') {
      const whenSignedOut = proxyOptions.whenSignedOut ?? 'silent';
      if (whenSignedOut !== 'silent') {
        if (pathname !== whenSignedOut) {
          return applyCookies(NextResponse.redirect(new URL(whenSignedOut, request.url)), set);
        }
      } else if (!request.cookies.has(a.names.ssoNone) && !request.nextUrl.searchParams.has('signin')) {
        const login = new URL('/auth/login', request.url);
        login.searchParams.set('silent', '1');
        login.searchParams.set('returnTo', `${pathname}${search}`);
        return applyCookies(NextResponse.redirect(login), set);
      }
    }

    // Pass new cookies to this render as well as to the browser.
    for (const { name, value } of set) request.cookies.set(name, value);
    return applyCookies(NextResponse.next({ request: { headers: request.headers } }), set);
  }

  return { auth, routeHandler, getSession, getViewer, stopViewingUrl, silentSignInFailed, proxy };
}

export type DsNext = ReturnType<typeof createDsNext>;

/** GET handler for app/.well-known/ds-app.json/route.ts. */
export function manifestRoute(manifest: () => DsAppManifest) {
  return function GET(): Response {
    return Response.json(manifest(), { headers: { 'cache-control': 'no-store' } });
  };
}

/** GET handler for app/api/health/route.ts. `check` throws when something the app needs is down. */
export function healthRoute(check?: () => Promise<void>) {
  return async function GET(): Promise<Response> {
    try {
      await check?.();
      return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } });
    } catch {
      return Response.json({ status: 'down' }, { status: 503, headers: { 'cache-control': 'no-store' } });
    }
  };
}

/**
 * The shell's "Signing you out" page: plain HTML, as it loads each app's
 * front-channel sign-out in a hidden frame and, with `moveOnTo`, moves on by
 * itself, with no script. Without `moveOnTo` it reports that signing out
 * didn't finish. It has no GDS stylesheet, so its colours repeat GDS 1.0's
 * tokens (the Digital Service ground and its text, the pane, surface base,
 * border subtle, content primary and secondary, the focus ring); change them
 * with GDS.
 */
function signingOutPage(page: {
  title: string;
  message: string;
  link: { href: string; label: string };
  moveOnTo?: string;
  frames: string[];
}): string {
  const font = 'ui-sans-serif, system-ui, sans-serif';
  const title = escapeHtml(page.title);
  const refresh = page.moveOnTo ? `<meta http-equiv="refresh" content="2;url=${escapeHtml(page.moveOnTo)}">` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${refresh}<title>${title}</title>
<style>
:root{color-scheme:light}
body{margin:0;min-height:100vh;display:grid;grid-template-rows:auto 1fr;gap:24px;padding:24px 16px 16px;box-sizing:border-box;background:#006dff;color:#1b1b1b;font:400 1rem/1.5 ${font}}
header{display:flex;align-items:center;gap:12px;min-height:56px;padding:0 16px;color:#ffffff}
.mark{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:#ffffff;color:#1b1b1b}
.mark svg{width:18px;height:18px}
.name{display:grid}
.name b{font:500 .9375rem/1.3 ${font}}
.name span{font:400 .625rem/1.3 ${font};text-transform:uppercase;opacity:.7}
main{display:grid;place-items:center;padding:24px;border-radius:32px;background:#f7f5f2}
.card{display:grid;justify-items:center;gap:12px;width:min(100%,26rem);box-sizing:border-box;padding:40px 32px;border:1px solid #dcdad7;border-radius:14px;background:#ffffff;text-align:center}
.spinner{width:32px;height:32px;margin-bottom:8px;border:3px solid #dcdad7;border-top-color:#1b1b1b;border-radius:50%;animation:spin .9s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.spinner{animation:none}}
h1{margin:0;font:500 1.25rem/1.3 ${font}}
p{margin:0;color:#525251}
a{color:#1b1b1b}
a:focus-visible{outline:2px solid #006dff;outline-offset:2px;border-radius:4px}
iframe{display:none}
</style></head>
<body>
<header><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14z"/><path d="M5 19l8-8"/></svg></span>
<span class="name"><b>Digital Service</b><span>for city climate teams</span></span></header>
<main><div class="card" role="${page.moveOnTo ? 'status' : 'alert'}">${page.moveOnTo ? '<span class="spinner" aria-hidden="true"></span>' : ''}
<h1>${title}</h1><p>${escapeHtml(page.message)}</p>
<p><a href="${escapeHtml(page.link.href)}">${escapeHtml(page.link.label)}</a></p></div></main>
${page.frames.map((src) => `<iframe src="${escapeHtml(src)}" title="Signing out" aria-hidden="true" tabindex="-1"></iframe>`).join('\n')}
</body></html>`;
}
