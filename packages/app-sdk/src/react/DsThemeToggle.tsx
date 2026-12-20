'use client';

import { useSyncExternalStore } from 'react';
import { DS_THEME_COOKIE, type DsTheme } from '../theme.js';
import { DsIcon } from './icons.js';

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

/** The theme the page shows now: the choice made, else the device's. */
function currentTheme(): DsTheme {
  const chosen = document.documentElement.getAttribute('data-theme');
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return darkQuery().matches ? 'dark' : 'light';
}

function subscribe(onChange: () => void) {
  const query = darkQuery();
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  query.addEventListener('change', onChange);
  return () => {
    observer.disconnect();
    query.removeEventListener('change', onChange);
  };
}

export interface DsThemeToggleProps {
  /**
   * Domain for the choice's cookie, so every app under one DS domain shares it
   * (e.g. ".digitalservice.example"). Leave out on localhost.
   */
  cookieDomain?: string;
}

/**
 * Switches between light and dark, for every DS app at once. Needs
 * dsThemeScript in <head> so the choice applies on the next page before it paints.
 */
export function DsThemeToggle({ cookieDomain }: DsThemeToggleProps) {
  const theme = useSyncExternalStore<DsTheme | null>(subscribe, currentTheme, () => null);
  const next: DsTheme = theme === 'dark' ? 'light' : 'dark';
  const label = theme === null ? 'Switch between light and dark' : `Switch to ${next} mode`;

  const choose = () => {
    document.documentElement.setAttribute('data-theme', next);
    const domain = cookieDomain ? `; domain=${cookieDomain}` : '';
    const secure = window.location.protocol === 'https:' ? '; secure' : '';
    document.cookie = `${DS_THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${domain}${secure}`;
  };

  return (
    <button type="button" className="ds-theme" aria-label={label} title={label} onClick={choose}>
      <DsIcon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}
