import { DsIcon } from "@open-earth-foundation/ds-app-sdk/react";
import Link from "next/link";
import styles from "./page.module.css";

// The header and lockup of the public pages: the landing and /developers.

export const SIGN_IN = "/auth/login?returnTo=%2Fhome";

export function Lockup({ sub = true }: { sub?: boolean }) {
  return (
    <span className={styles.lockup}>
      <span className="ds-tile ds-tile--mark" aria-hidden="true">
        <DsIcon name="leaf" />
      </span>
      <span className={styles.lockupText}>
        <b>Digital Service</b>
        {sub ? <span>for city climate teams</span> : null}
      </span>
    </span>
  );
}

/** A link that isn't there yet: shown dimmed, and read as "…, coming soon". */
export function Soon({ children }: { children: string }) {
  return (
    <span className={styles.soon} title="Coming soon">
      {children}
      <span className="visually-hidden">, coming soon</span>
    </span>
  );
}

/** On the landing the lockup is plain; elsewhere it links to the landing. */
export function PublicHeader({ home = false }: { home?: boolean }) {
  return (
    <header className={styles.top}>
      {home ? (
        <Lockup />
      ) : (
        <Link href="/" className={styles.lockupLink} aria-label="Digital Service. Go to the start page">
          <Lockup />
        </Link>
      )}
      <nav className={styles.nav} aria-label="Digital Service">
        <Soon>Contact</Soon>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler: needs a full page load, never a prefetch */}
        <a className={styles.signIn} href={SIGN_IN}>
          Sign in
        </a>
      </nav>
    </header>
  );
}
