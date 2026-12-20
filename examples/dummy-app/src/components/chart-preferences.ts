'use client';

import { useSyncExternalStore } from 'react';
import { SECTORS, type SectorCode } from '@/lib/example';

/**
 * How the charts on Overview look: set in Settings, saved in this browser
 * (localStorage) and nowhere else. The server renders the defaults; the browser
 * switches to the saved choices once the page has loaded.
 */
export interface ChartPreferences {
  unit: 't' | 'kt';
  sectors: SectorCode[];
  showTarget: boolean;
}

export const DEFAULT_PREFERENCES: ChartPreferences = {
  unit: 't',
  sectors: SECTORS.map((sector) => sector.code),
  showTarget: true,
};

const KEY = 'dummy-app.chart-preferences';
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: ChartPreferences } | undefined;
/** Used when the browser blocks storage: the choices last until the page is left. */
let memory: string | null = null;

function parse(raw: string | null): ChartPreferences {
  try {
    const saved = JSON.parse(raw ?? 'null') as Partial<ChartPreferences> | null;
    if (!saved) return DEFAULT_PREFERENCES;
    const sectors = SECTORS.map((sector) => sector.code).filter((code) => saved.sectors?.includes(code));
    return {
      unit: saved.unit === 'kt' ? 'kt' : 't',
      sectors: sectors.length > 0 ? sectors : DEFAULT_PREFERENCES.sectors,
      showTarget: saved.showTarget !== false,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function read(): ChartPreferences {
  let raw = memory;
  try {
    raw = window.localStorage.getItem(KEY) ?? memory;
  } catch {
    // Storage blocked: what was chosen on this page.
  }
  if (cache?.raw !== raw) cache = { raw, value: parse(raw) };
  return cache.value;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function saveChartPreferences(next: ChartPreferences) {
  memory = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {
    // Storage blocked: kept in memory only.
  }
  listeners.forEach((listener) => listener());
}

export function useChartPreferences(): ChartPreferences {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_PREFERENCES);
}

export const isDefault = (preferences: ChartPreferences) =>
  preferences.unit === DEFAULT_PREFERENCES.unit &&
  preferences.showTarget === DEFAULT_PREFERENCES.showTarget &&
  preferences.sectors.length === DEFAULT_PREFERENCES.sectors.length;
