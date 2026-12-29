import { config } from "./config.ts";

// The App Registry and the signed-in person, from the shell API.

export interface RegisteredApp {
  id: string;
  status: string;
  entryUrl: string | null;
  records: { snapshotsUrl: string; contract: string } | null;
}

async function shell<T>(path: string, token?: string): Promise<{ status: number; data: T | null }> {
  const response = await fetch(`${config.shellApiUrl}${path}`, {
    headers: { accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) return { status: response.status, data: null };
  const body = (await response.json()) as { data: T };
  return { status: response.status, data: body.data };
}

export async function registeredApp(id: string): Promise<RegisteredApp | null> {
  return (await shell<RegisteredApp>(`/apps/${encodeURIComponent(id)}`)).data;
}

export async function registeredApps(): Promise<RegisteredApp[]> {
  return (await shell<RegisteredApp[]>("/apps")).data ?? [];
}

/** Whose data a request may read, and from which apps. */
export interface Reader {
  /** The signed-in person, or the person an OEF admin is viewing as. */
  sub: string;
  /**
   * The registry ids of the apps whose rows the caller may read: for an app's
   * own token, only that app's. Null for the shell's token, which acts for
   * the person in every app.
   */
  apps: string[] | null;
}

/** The shell API knows who is calling and for which app. Null when the token isn't valid. */
export async function reader(token: string): Promise<Reader | null> {
  const me = await shell<{
    sub: string;
    viewingAs: { sub: string } | null;
    app: { ids: string[] } | null;
  }>("/me", token);
  if (!me.data) return null;
  return readerFrom(me.data);
}

export function readerFrom(me: { sub: string; viewingAs: { sub: string } | null; app?: { ids: string[] } | null }): Reader {
  // A shell API that doesn't say which app is calling gets the narrowest answer: none.
  const apps = me.app === undefined ? [] : me.app === null ? null : me.app.ids;
  return { sub: me.viewingAs?.sub ?? me.sub, apps };
}
