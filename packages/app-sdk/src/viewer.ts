import type { DsSession, DsUser } from './auth.js';

/**
 * Who a page is for. Usually the signed-in person. While an OEF admin views
 * Digital Service as someone (started on the shell), it is that someone, and
 * read only: show their data, save nothing.
 */
export interface DsViewer {
  /** The person to show, and whose data to read. */
  user: DsUser;
  /** The signed-in OEF admin while viewing as `user`. Null otherwise. */
  actor: DsUser | null;
  /** True while viewing as someone. The app must refuse every change. */
  readOnly: boolean;
  /** When the view ends by itself (ISO 8601). Null when not viewing as anyone. */
  viewEndsAt: string | null;
}

interface MeBody {
  data?: { viewingAs?: { sub?: string; email?: string | null; name?: string | null; endsAt?: string } | null };
}

/**
 * Asks the shell API (GET /me, with the user's own access token) whether an
 * OEF admin is viewing as someone. When the shell can't be reached, the page
 * is for the signed-in person, as without the shell.
 */
export async function fetchDsViewer(shellApiUrl: string | undefined, session: DsSession): Promise<DsViewer> {
  const self: DsViewer = { user: session.user, actor: null, readOnly: false, viewEndsAt: null };
  if (!shellApiUrl) return self;
  try {
    const response = await fetch(`${shellApiUrl.replace(/\/+$/, '')}/me`, {
      headers: { accept: 'application/json', authorization: `Bearer ${session.accessToken}` },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return self;
    const viewingAs = ((await response.json()) as MeBody).data?.viewingAs;
    if (!viewingAs?.sub) return self;
    return {
      user: { sub: viewingAs.sub, email: viewingAs.email ?? null, name: viewingAs.name ?? null },
      actor: session.user,
      readOnly: true,
      viewEndsAt: viewingAs.endsAt ?? null,
    };
  } catch {
    return self;
  }
}
