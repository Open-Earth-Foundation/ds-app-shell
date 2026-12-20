'use client';

import { AppShell, Badge, Button, Drawer } from '@open-earth-foundation/gds-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { DsCatalogueApp } from '../catalogue.js';
import { DsThemeToggle } from './DsThemeToggle.js';
import { DsAppTile, DsIcon, dsInitials } from './icons.js';

export interface DsTopBarUser {
  name: string | null;
  email: string | null;
}

export interface DsTopBarProps {
  /** The app this bar sits in. Leave out on the shell's own pages. */
  current?: { id: string; name: string; icon?: string | null };
  /** The shell's home page, e.g. http://localhost:3000/home: "Back to your home" in the apps menu. */
  homeUrl: string;
  /** In an app: where its own name and icon lead, the app's start page. Default "/". */
  appHomeUrl?: string;
  /** Cookie domain for the light/dark choice (DsThemeToggle). Leave out on localhost. */
  themeCookieDomain?: string;
  /** Every DS app, for the apps menu (fetchDsCatalogue). */
  apps: DsCatalogueApp[];
  /** The person the page is for (DsViewer.user). Null shows no account button. */
  user: DsTopBarUser | null;
  /**
   * The signed-in OEF admin while viewing as `user` (DsViewer.actor). Shows a
   * "Viewing as" banner with "Stop viewing".
   */
  actor?: DsTopBarUser | null;
  /** Where "Stop viewing" goes: the shell's /view-as/stop (DsNext.stopViewingUrl). */
  stopViewingUrl?: string;
  /** Where the "Sign out" form posts. Default /auth/logout on this app. */
  signOutAction?: string;
  /** Text of the home row in the apps menu. */
  homeLabel?: string;
}

/**
 * The Digital Service top bar, the same in every app: the lockup (where you
 * are: in an app, it leads to the app's own start page), light or dark, the
 * person's avatar with "Sign out", and the nine-square button that opens
 * "Digital Service Apps", with the way back to the DS home. Built on GDS
 * components and tokens; import '@open-earth-foundation/ds-app-sdk/top-bar.css'.
 */
export function DsTopBar({
  current,
  homeUrl,
  appHomeUrl = '/',
  themeCookieDomain,
  apps,
  user,
  actor = null,
  stopViewingUrl = '/view-as/stop',
  signOutAction = '/auth/logout',
  homeLabel = 'Back to your home',
}: DsTopBarProps) {
  const brand = (
    <a
      className="ds-lockup"
      href={current ? appHomeUrl : homeUrl}
      aria-label={current ? `${current.name}, part of Digital Service. Start page of ${current.name}` : 'Digital Service. Go to your home'}
    >
      {current ? (
        <DsAppTile name={current.name} icon={current.icon} mark />
      ) : (
        <span className="ds-tile ds-tile--mark" aria-hidden="true">
          <DsIcon name="leaf" />
        </span>
      )}
      <span className="ds-lockup__text">
        <b>{current ? current.name : 'Digital Service'}</b>
        <span>{current ? 'part of Digital Service' : 'for city climate teams'}</span>
      </span>
    </a>
  );

  return (
    <>
      <AppShell.TopBar
        className="ds-topbar"
        brand={brand}
        actions={
          <>
            <DsThemeToggle cookieDomain={themeCookieDomain} />
            {user ? <AccountMenu user={user} actor={actor} stopViewingUrl={stopViewingUrl} signOutAction={signOutAction} /> : null}
            <AppsMenu current={current?.id} homeUrl={homeUrl} apps={apps} homeLabel={homeLabel} />
          </>
        }
      />
      {user && actor ? <ViewingBanner user={user} stopViewingUrl={stopViewingUrl} /> : null}
    </>
  );
}

/** Shown on every page while an OEF admin views Digital Service as someone. */
function ViewingBanner({ user, stopViewingUrl }: { user: DsTopBarUser; stopViewingUrl: string }) {
  const who = user.name || user.email || 'someone';
  return (
    <div className="ds-viewing" role="status">
      <p className="ds-viewing__text">
        You are viewing Digital Service as <strong>{who}</strong>
        {user.name && user.email ? ` (${user.email})` : ''}. Read only: nothing can be saved.
      </p>
      <Button nativeButton={false} render={<a href={stopViewingUrl} className="ds-viewing__stop" role="link" />} variant="secondary" size="sm">
        Stop viewing
      </Button>
    </div>
  );
}

function AccountMenu({
  user,
  actor,
  stopViewingUrl,
  signOutAction,
}: {
  user: DsTopBarUser;
  actor: DsTopBarUser | null;
  stopViewingUrl: string;
  signOutAction: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const label = user.name || user.email || 'Your account';

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="ds-account" ref={root}>
      <button
        ref={button}
        type="button"
        className="ds-avatar"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${label}: account`}
        onClick={() => setOpen((value) => !value)}
      >
        {dsInitials(label)}
      </button>
      <div id={panelId} className="ds-account__panel" hidden={!open}>
        <p className="ds-account__name">{user.name || 'Signed in'}</p>
        {user.email ? <p className="ds-account__email">{user.email}</p> : null}
        {actor ? (
          <>
            <p className="ds-account__note">
              Viewing as this person. You are signed in as {actor.name || actor.email}.
            </p>
            <Button nativeButton={false} render={<a href={stopViewingUrl} role="link" />} variant="secondary" size="sm">
              Stop viewing
            </Button>
          </>
        ) : null}
        <form method="post" action={signOutAction}>
          <Button type="submit" variant="secondary" size="sm">
            Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}

function AppsMenu({
  current,
  homeUrl,
  apps,
  homeLabel,
}: {
  current?: string;
  homeUrl: string;
  apps: DsCatalogueApp[];
  homeLabel: string;
}) {
  const onHome = !current;
  return (
    <Drawer.Root side="end">
      <Drawer.Trigger className="ds-waffle" aria-label="Digital Service apps">
        {Array.from({ length: 9 }, (_, index) => (
          <i key={index} aria-hidden="true" />
        ))}
      </Drawer.Trigger>
      <Drawer.Popup className="ds-menu" title="Digital Service Apps" description="Access to your Apps" closeLabel="Close">
        <ul className="ds-menu__cards">
          {apps.map((app) => {
            const isCurrent = app.id === current;
            const opens = app.status === 'live' && app.entryUrl;
            const inner = (
              <>
                <span className="ds-menu__top">
                  <DsAppTile name={app.name} icon={app.icon} />
                  {opens ? null : (
                    <Badge kind="neutral" variant="subtle">
                      In design
                    </Badge>
                  )}
                </span>
                <b>{app.name}</b>
                <span>{app.tagline}</span>
              </>
            );
            return (
              <li key={app.id}>
                {opens ? (
                  <a
                    className={isCurrent ? 'ds-menu__card is-current' : 'ds-menu__card'}
                    href={app.entryUrl!}
                    aria-current={isCurrent ? 'page' : undefined}
                  >
                    {inner}
                  </a>
                ) : (
                  <div className="ds-menu__card is-soon">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
        {apps.length === 0 ? <p className="ds-menu__empty">The list of apps can’t be loaded right now.</p> : null}
        {onHome ? (
          <div className="ds-menu__home" aria-current="page">
            <DsIcon name="home" />
            <span>
              <b>{homeLabel}</b>
              <span>Your start page in Digital Service</span>
            </span>
          </div>
        ) : (
          <a className="ds-menu__home" href={homeUrl}>
            <DsIcon name="home" />
            <span>
              <b>{homeLabel}</b>
              <span>Your start page in Digital Service</span>
            </span>
            <DsIcon name="arrow-right" />
          </a>
        )}
      </Drawer.Popup>
    </Drawer.Root>
  );
}
