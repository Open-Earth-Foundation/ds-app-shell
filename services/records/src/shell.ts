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

/**
 * Whose data this request may read: the signed-in person, or the person an
 * OEF admin is viewing as (the shell API knows). Null when the token isn't valid.
 */
export async function effectiveUser(token: string): Promise<{ sub: string } | null> {
  const me = await shell<{ sub: string; viewingAs: { sub: string } | null }>("/me", token);
  if (!me.data) return null;
  return { sub: me.data.viewingAs?.sub ?? me.data.sub };
}
