import type { DsStage } from './manifest.js';

/** An app in the DS catalogue (GET /apps on the shell API). */
export interface DsCatalogueApp {
  id: string;
  name: string;
  tagline: string;
  stage: DsStage;
  status: 'live' | 'in-design';
  entryUrl: string | null;
  icon: string | null;
  frontchannelLogoutUrl?: string | null;
}

export const DS_STAGES: DsStage[] = ['Plan', 'Implement', 'Monitor', 'Report', 'Across the journey', 'Other'];

/**
 * The catalogue of DS apps, for the apps menu. Public data. Answers an empty
 * list when the shell API can't be reached, so an app still works on its own.
 */
export async function fetchDsCatalogue(shellApiUrl: string | undefined, init?: RequestInit): Promise<DsCatalogueApp[]> {
  if (!shellApiUrl) return [];
  const headers = new Headers(init?.headers);
  if (!headers.has('accept')) headers.set('accept', 'application/json');
  try {
    const response = await fetch(`${shellApiUrl.replace(/\/+$/, '')}/apps`, {
      ...init,
      headers,
      signal: init?.signal ?? AbortSignal.timeout(3000),
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { data?: DsCatalogueApp[] };
    return Array.isArray(body.data) ? body.data : [];
  } catch {
    return [];
  }
}
