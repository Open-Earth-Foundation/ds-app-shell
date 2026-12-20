// The shell API (api/): the App Registry and the signed-in user.

const API_URL = (process.env.SHELL_API_URL ?? 'http://localhost:3001').replace(/\/+$/, '');

export type Stage = 'Plan' | 'Implement' | 'Monitor' | 'Report' | 'Across the journey';

export interface ShellApp {
  id: string;
  name: string;
  tagline: string;
  stage: Stage;
  workstream: string;
  ownerSquad: string;
  status: 'live' | 'in-design';
  version: string;
  entryUrl: string | null;
  launchMode: 'link' | 'embedded';
  oidcClientId: string;
  requiredPermission: string;
  icon: string | null;
  healthUrl: string | null;
  frontchannelLogoutUrl: string | null;
  manifestUrl: string | null;
  source: 'seed' | 'manifest';
  sortOrder: number;
  installedAt: string;
  updatedAt: string;
}

export interface Me {
  sub: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  devFake: boolean;
}

export const STAGES: Stage[] = ['Plan', 'Implement', 'Monitor', 'Report', 'Across the journey'];

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...rest,
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        ...(rest.body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(503, 'The Digital Service API can’t be reached.');
  }
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as { data?: T; message?: string | string[]; errors?: string[] } | null;
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(' ') : (body?.message ?? response.statusText);
    throw new ApiError(response.status, message, body?.errors ?? []);
  }
  return body?.data as T;
}

/** Every app in the registry, in launcher order. Public. */
export function listApps(): Promise<ShellApp[]> {
  return call<ShellApp[]>('/apps');
}

export function getMe(token: string): Promise<Me> {
  return call<Me>('/me', { token });
}

export function installApp(token: string, manifestUrl: string): Promise<ShellApp> {
  return call<ShellApp>('/apps', { method: 'POST', token, body: JSON.stringify({ manifestUrl }) });
}

export function setAppStatus(token: string, id: string, status: ShellApp['status']): Promise<ShellApp> {
  return call<ShellApp>(`/apps/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: JSON.stringify({ status }) });
}

export function removeApp(token: string, id: string): Promise<void> {
  return call<void>(`/apps/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

export function groupByStage(apps: ShellApp[]): { stage: Stage; apps: ShellApp[] }[] {
  return STAGES.map((stage) => ({ stage, apps: apps.filter((app) => app.stage === stage) })).filter((group) => group.apps.length > 0);
}

/** "Plan." but "Across the journey", as in the Prototype Lab. */
export function stageHeading(stage: Stage): string {
  return stage.includes(' ') ? stage : `${stage}.`;
}
