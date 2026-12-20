import { DsAppTile, DsIcon } from "@open-earth-foundation/ds-app-sdk/react";
import { Suspense } from "react";
import { Alert, Badge } from "@/components/gds";
import { groupByStage, listApps, type ShellApp, type Stage, stageHeading } from "@/lib/api";
import styles from "./page.module.css";

// The landing page: Prototype Lab landing v1 (Michael Reuss's v3.3 landing,
// rebuilt on GDS). The words are the lab's.

const FIELDS: Record<Stage, string> = {
  Plan: "Dedicated tools to design your city’s climate action.",
  Implement: "Bring your city’s plan into action.",
  Monitor: "Track your progress and show to the world.",
  Report: "Report on your climate action progress.",
  "Across the journey": "Guidance for every step.",
};

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

const SIGN_IN = "/auth/login?returnTo=%2Fhome";

function Lockup({ sub = true }: { sub?: boolean }) {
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

function Soon({ children }: { children: string }) {
  return (
    <span className={styles.soon} aria-disabled="true" title="Coming soon">
      {children}
    </span>
  );
}

export default function Landing() {
  return (
    <div className={styles.landing}>
      <header className={styles.top}>
        <Lockup />
        <nav className={styles.nav} aria-label="Digital Service">
          <Soon>Contact</Soon>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler: needs a full page load, never a prefetch */}
          <a className={styles.signIn} href={SIGN_IN}>
            Sign in
          </a>
        </nav>
      </header>
      <main id="main">
        <Suspense fallback={<Hero count={null} />}>
          <LandingContent />
        </Suspense>
      </main>
    </div>
  );
}

function Hero({ count }: { count: number | null }) {
  // "Nine focused apps" once the catalogue is in; "Focused apps" while it loads or if it can't be read.
  const lead = count !== null && WORDS[count] ? `${WORDS[count]} focused` : "Focused";
  return (
    <section className={styles.hero}>
      <h1>
        Easy to use.
        <br />
        Easy to trust.
      </h1>
      <p>
        Digital Service allows city climate teams to collaborate on climate action and report directly from their work.{" "}
        {lead} apps, one guided path, so working with and reporting
        on your city’s climate action is easy to do and easy to trust.
      </p>
      <div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler: needs a full page load, never a prefetch */}
        <a className={styles.cta} href={SIGN_IN}>
          Sign in
        </a>
      </div>
    </section>
  );
}

function Field({ stage, apps }: { stage: Stage; apps: ShellApp[] }) {
  return (
    <div className={styles.field}>
      <h2>{stageHeading(stage)}</h2>
      <p>{FIELDS[stage]}</p>
      <ul className={styles.apps}>
        {apps.map((app) => (
          <li key={app.id}>
            {app.status === "live" && app.entryUrl ? (
              <a className={styles.app} href={app.entryUrl}>
                <DsAppTile name={app.name} icon={app.icon} />
                <span className={styles.appText}>
                  <b>{app.name}</b>
                  <span>{app.tagline}</span>
                </span>
              </a>
            ) : (
              <span className={`${styles.app} ${styles.isSoon}`} aria-disabled="true">
                <DsAppTile name={app.name} icon={app.icon} />
                <span className={styles.appText}>
                  <b>{app.name}</b>
                  <span>{app.tagline}</span>
                  <span className={styles.tag}>
                    <Badge kind="neutral">In design</Badge>
                  </span>
                </span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

async function LandingContent() {
  const apps = await listApps().catch(() => null);
  const named = (id: string) => apps?.find((app) => app.id === id)?.name;
  const ownApps = [named("ghgi"), named("cap"), named("crva")].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1");
  const year = new Date().getFullYear();

  return (
    <>
      <Hero count={apps ? apps.length : null} />
      {apps ? (
        <section className={styles.fields} aria-label="The apps, by step of the journey">
          {groupByStage(apps).map(({ stage, apps: list }) => (
            <Field key={stage} stage={stage} apps={list} />
          ))}
        </section>
      ) : (
        <div className={styles.notice}>
          <Alert kind="warning" title="The apps can’t be shown right now">
            Try again in a moment.
          </Alert>
        </div>
      )}
      <section className={styles.how}>
        <div className={styles.howHead}>
          <p className="kicker">Three steps</p>
          <h2>How the apps fit together</h2>
        </div>
        <ol className={styles.steps}>
          {[
            ["Step 01", "Work in your own apps", `${ownApps || "Your apps"} hold your data year-round — the same tools you would use even without a reporting deadline`],
            ["Step 02", "Import it into Report. Deliberately", "Nothing enters your report without you choosing it and reviewing exactly where it came from."],
            ["Step 03", "See it land in Monitor", "Once submitted, your trajectory and recognition live in one place, separate from the work itself."],
          ].map(([step, title, text]) => (
            <li key={step} className={styles.step}>
              <span className={styles.stepKey}>
                <span>{step}</span>
                <i aria-hidden="true" />
              </span>
              <b>{title}</b>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <footer className={styles.foot}>
        <div className={styles.footRow}>
          <Lockup sub={false} />
          <nav className={styles.nav} aria-label="About Digital Service">
            <Soon>Contact</Soon>
            <Soon>Methodology</Soon>
            <Soon>About</Soon>
          </nav>
        </div>
        <p>
          © {year} Digital Service. All rights reserved. A service of Global Covenant of Mayors, supported by C40 Cities Climate
          Leadership Group.
        </p>
      </footer>
    </>
  );
}
