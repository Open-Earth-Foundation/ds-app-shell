'use client';

import { AppShell, Badge, Button, Drawer } from '@open-earth-foundation/gds-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { DsCatalogueApp } from '../catalogue.js';
import { DsAppTile, DsIcon, dsInitials } from './icons.js';

export interface DsTopBarUser {
  name: string | null;
  email: string | null;
}

export interface DsTopBarProps {
  /** The app this bar sits in. Leave out on the shell's own pages. */
  current?: { id: string; name: string; icon?: string | null };
  /** The shell's home page, e.g. http://localhost:3000/home. */
  homeUrl: string;
  /** Every DS app, for the apps menu (fetchDsCatalogue). */
  apps: DsCatalogueApp[];
  /** The signed-in person. Null shows no account button. */
  user: DsTopBarUser | null;
  /** Where the "Sign out" form posts. Default /auth/logout on this app. */
  signOutAction?: string;
  /** Text of the home row in the apps menu. */
  homeLabel?: string;
}

/**
 * The Digital Service top bar, the same in every app: the lockup (where you
 * are, and the way home), the person's avatar with "Sign out", and the
 * nine-square button that opens "Digital Service Apps". Built on GDS
 * components and tokens; import '@open-earth-foundation/ds-app-sdk/top-bar.css'.
 */
export function DsTopBar({ current, homeUrl, apps, user, signOutAction = '/auth/logout', homeLabel = 'Back to your home' }: DsTopBarProps) {
  const brand = (
    <a
      className="ds-lockup"
      href={homeUrl}
      aria-label={current ? `${current.name}, part of Digital Service. Go to your home` : 'Digital Service. Go to your home'}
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
    <AppShell.TopBar
      className="ds-topbar"
      brand={brand}
      actions={
        <>
          {user ? <AccountMenu user={user} signOutAction={signOutAction} /> : null}
          <AppsMenu current={current?.id} homeUrl={homeUrl} apps={apps} homeLabel={homeLabel} />
        </>
      }
    />
  );
}

function AccountMenu({ user, signOutAction }: { user: DsTopBarUser; signOutAction: string }) {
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
