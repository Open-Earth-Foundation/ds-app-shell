import { DsAppTile } from "@open-earth-foundation/ds-app-sdk/react";
import Link from "next/link";
import { Suspense } from "react";
import { Alert, Badge } from "@/components/gds";
import { groupByStage, listApps, type ShellApp, type Stage, stageHeading } from "@/lib/api";
import styles from "./page.module.css";
import { Lockup, PublicHeader, SIGN_IN, Soon } from "./PublicHeader";

// The landing page: Prototype Lab landing v1 (Michael Reuss's v3.3 landing,
// rebuilt on GDS). The words are the lab's.

const FIELDS: Record<Stage, string> = {
  Plan: "Dedicated tools to design your city’s climate action.",
  Implement: "Bring your city’s plan into action.",
  Monitor: "Track your progress and show to the world.",
  Report: "Report on your climate action progress.",
  "Across the journey": "Guidance for every step.",
  Other: "Apps that don’t belong to one step of the journey.",
};

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

export default function Landing() {
  return (
    <div className={styles.landing}>
      <PublicHeader home />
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
        {/* A route handler: a plain link, so a full page load and never a prefetch. */}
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

/** The copyright year, cached: reading the clock while prerendering is an error with cacheComponents. */
async function thisYear() {
  "use cache";
  return new Date().getFullYear();
}

async function LandingContent() {
  // The landing shows the journey: five steps, in one row. Other (example apps) is only on the signed-in home.
  const apps = await listApps()
    .then((list) => list.filter((app) => app.stage !== "Other"))
    .catch(() => null);
  const named = (id: string) => apps?.find((app) => app.id === id)?.name;
  const ownApps = [named("ghgi"), named("cap"), named("crva")].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1");
  const year = await thisYear();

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
      <section className={styles.join} aria-labelledby="join">
        <div className={styles.howHead}>
          <p className="kicker">For app teams</p>
          <h2 id="join">Be part of Digital Service</h2>
          <p>
            Each app in Digital Service is its own web app, built by its own team. These are the rules every app
            follows, and the Digital Service Tech Team registers each app and its sign-in.
          </p>
        </div>
        <ul className={styles.rules}>
          {[
            ["Sign in with Digital Service", "People use one Digital Service account in every app. No app asks for a password of its own."],
            ["Say who the app is", "A manifest at /.well-known/ds-app.json gives its name, its step of the journey and its address."],
            ["Look like Digital Service", "The Digital Service top bar and GDS, the design system, so every app feels like one service."],
            ["Keep its own data", "Each app has its own database. What other apps need goes to the data warehouse, as a contract says."],
          ].map(([title, text]) => (
            <li key={title} className={styles.rule}>
              <b>{title}</b>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <p className={styles.joinMore}>
          <Link href="/developers">How to build an app for Digital Service</Link>
        </p>
      </section>
      <footer className={styles.foot}>
        <div className={styles.footRow}>
          <Lockup sub={false} />
          <nav className={styles.nav} aria-label="About Digital Service">
            <Soon>Contact</Soon>
            <Soon>Methodology</Soon>
            <Soon>About</Soon>
            <Link className={styles.signIn} href="/developers">
              For app teams
            </Link>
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
