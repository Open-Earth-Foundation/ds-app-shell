'use client';

import { AppShell, Badge, Banner, Button, Drawer, Footer, Tag, TopBar } from '@open-earth-foundation/gds-react';
import type { FooterLink, TopBarLink } from '@open-earth-foundation/gds-react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import type { DsCatalogueApp } from '../catalogue.ts';
import { DsAppTile, DsIcon, dsInitials } from './icons.tsx';

export interface DsTopBarUser {
  name: string | null;
  email: string | null;
}

export interface DsTopBarProps {
  /** The app this bar sits in. Leave out on the shell's own pages. */
  current?: { id: string; name: string; icon?: string | null };
  /** The shell's home page, e.g. http://localhost:3000/home: the logo, and "Back to your home" in the apps menu. */
  homeUrl: string;
  /** In an app: where its own name and icon lead, the app's start page. Default "/". */
  appHomeUrl?: string;
  /** Every DS app, for the apps menu (fetchDsCatalogue). */
  apps: DsCatalogueApp[];
  /** The person the page is for (DsViewer.user). Null is the public bar: `links` and `signInUrl`, no apps menu. */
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
  /** Links at the end of the bar, before the apps menu: on public pages, for example. */
  links?: TopBarLink[];
  /** The public bar's "Sign in" button leads here. Without it, the public bar has no button. */
  signInUrl?: string;
}

/**
 * The Digital Service top bar, the same in every app: GDS's TopBar on the
 * Digital Service ground. At the start the GCoM Digital Service logo, which
 * leads to the person's home (in an app: the app's own lockup, which leads to
 * the app's start page), then the nine-square button that opens "Digital
 * Service Apps", with the way back to the DS home, and the person's avatar
 * with "Sign out". Put it in AppShell.Top, or use DsFrame, which does. Import
 * '@open-earth-foundation/ds-app-sdk/top-bar.css'.
 */
export function DsTopBar({
  current,
  homeUrl,
  appHomeUrl = '/',
  apps,
  user,
  actor = null,
  stopViewingUrl = '/view-as/stop',
  signOutAction = '/auth/logout',
  homeLabel = 'Back to your home',
  links,
  signInUrl,
}: DsTopBarProps) {
  const lockup = current ? (
    <a
      className="ds-lockup"
      href={appHomeUrl}
      aria-label={`${current.name}, part of Digital Service. Start page of ${current.name}`}
    >
      <DsAppTile name={current.name} icon={current.icon} mark />
      <span className="ds-lockup__text">
        <b>{current.name}</b>
        <span>part of Digital Service</span>
      </span>
    </a>
  ) : undefined;

  return (
    <>
      <TopBar
        type="digital-service"
        className="ds-topbar"
        homeHref={homeUrl}
        start={lockup}
        links={links}
        toolSwitcher={user ? <AppsMenu current={current?.id} homeUrl={homeUrl} apps={apps} homeLabel={homeLabel} /> : undefined}
        account={
          user ? (
            <AccountMenu user={user} actor={actor} stopViewingUrl={stopViewingUrl} signOutAction={signOutAction} />
          ) : undefined
        }
        signIn={
          signInUrl ? (
            <Button
              nativeButton={false}
              variant="secondary"
              on="inverse"
              className="ds-topbar__sign-in"
              render={<a href={signInUrl} role="link" />}
            >
              Sign in
            </Button>
          ) : undefined
        }
      />
      {user && actor ? <ViewingBanner user={user} stopViewingUrl={stopViewingUrl} /> : null}
    </>
  );
}

export interface DsFrameProps extends DsTopBarProps {
  /** The page, in the content pane (GDS AppShell.Main, the page's <main id="main">). */
  children: ReactNode;
  /** A class for the content pane. */
  paneClassName?: string;
  /** A Digital Service tool's colour for the ground (GDS data-gds-tool). Default: Digital Service. */
  tool?: string;
  /** Links in the footer, under the pane. */
  footerLinks?: FooterLink[];
  /** The footer's copyright line. */
  footerCopyright?: ReactNode;
  /** Extra props for the frame's root element. */
  rootProps?: Omit<ComponentPropsWithoutRef<'div'>, 'children'>;
}

/**
 * The page frame of every Digital Service page, from GDS 1.0: the ground, the
 * top bar (DsTopBar), the content pane with the page in it (<main id="main">,
 * the target of a "Skip to content" link) and the footer. Put it in the root
 * layout, around {children}; a page then renders its content, with no <main>.
 */
export function DsFrame({
  children,
  paneClassName,
  tool,
  footerLinks,
  footerCopyright,
  rootProps,
  ...bar
}: DsFrameProps) {
  return (
    <AppShell.Root {...rootProps} className={['ds-frame', rootProps?.className].filter(Boolean).join(' ')} data-gds-tool={tool}>
      <AppShell.Top>
        <DsTopBar {...bar} />
      </AppShell.Top>
      <AppShell.Main id="main" className={paneClassName}>
        {children}
      </AppShell.Main>
      <Footer links={footerLinks} navLabel="Digital Service" copyright={footerCopyright} />
    </AppShell.Root>
  );
}

/** Shown under the top bar on every page while an OEF admin views Digital Service as someone. */
function ViewingBanner({ user, stopViewingUrl }: { user: DsTopBarUser; stopViewingUrl: string }) {
  const who = user.name || user.email || 'someone';
  return (
    <Banner
      className="ds-viewing"
      size="small"
      title={
        <>
          You are viewing Digital Service as <mark>{who}</mark>
          {user.name && user.email ? ` (${user.email})` : ''}.
        </>
      }
      tag={
        <Tag variant="attention" on="inverse">
          Read only
        </Tag>
      }
      description="Nothing can be saved."
      action={
        <Button nativeButton={false} render={<a href={stopViewingUrl} role="link" />} variant="action" size="sm">
          Stop viewing
        </Button>
      }
    />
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
        className="ds-account__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${label}: account`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="ds-account__label" aria-hidden="true">
          {label}
        </span>
        <TopBar.Avatar aria-hidden="true">{dsInitials(label)}</TopBar.Avatar>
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
