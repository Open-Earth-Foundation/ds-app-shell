import { DsAppTile, DsIcon } from "@open-earth-foundation/ds-app-sdk/react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert, Badge, Button } from "@/components/gds";
import { ShellTopBar } from "@/components/ShellTopBar";
import { getMe, groupByStage, listApps, pageViewer, type ShellApp, type Stage, stageHeading } from "@/lib/api";
import { ds } from "@/lib/ds";
import styles from "./home.module.css";

export const metadata: Metadata = { title: "Home" };

// The fields of the journey, as in the Prototype Lab's frame v2.
const FIELDS: Record<Stage, string> = {
  Plan: "Dedicated tools to design your city’s climate action.",
  Implement: "Bring your city’s plan into action.",
  Monitor: "Track your progress and show it to the world.",
  Report: "Report on your climate action progress.",
  "Across the journey": "Guidance for every step.",
};

export default function HomePage() {
  return (
    <Suspense fallback={<p className="loading">Loading your home…</p>}>
      <Home />
    </Suspense>
  );
}

function AppRow({ app }: { app: ShellApp }) {
  const opens = app.status === "live" && app.entryUrl;
  const inner = (
    <>
      <DsAppTile name={app.name} icon={app.icon} />
      <span className={styles.appText}>
        <b>{app.name}</b>
        <span>{app.tagline}</span>
      </span>
    </>
  );
  return opens ? (
    <a className={styles.app} href={app.entryUrl!}>
      {inner}
      <span className={styles.go}>
        <DsIcon name="arrow-right" />
      </span>
    </a>
  ) : (
    <div className={`${styles.app} ${styles.isSoon}`}>
      {inner}
      <Badge kind="neutral">In design</Badge>
    </div>
  );
}

async function Home() {
  const session = await ds.getSession();
  if (!session) redirect("/");
  const [apps, me] = await Promise.all([listApps().catch(() => null), getMe(session.accessToken).catch(() => null)]);
  const viewer = pageViewer(me, session.user);
  const firstName = (viewer.user.name ?? "").split(" ")[0];

  return (
    <>
      <ShellTopBar viewer={viewer} apps={apps ?? []} />
      <main id="main" className="page">
        <div className="page-head page-head__row">
          <h1>{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
          {viewer.isAdmin ? (
            <div className={styles.adminActions}>
              <Button variant="secondary" nativeButton={false} render={<a href="/admin/apps" className="button-link" role="link" />}>
                Manage apps
              </Button>
              <Button variant="secondary" nativeButton={false} render={<a href="/admin/people" className="button-link" role="link" />}>
                View as someone
              </Button>
            </div>
          ) : null}
        </div>
        <section className={styles.section} aria-labelledby="all-apps">
          <p className="kicker" id="all-apps">
            All of Digital Service
          </p>
          {apps ? (
            <div className={styles.fields}>
              {groupByStage(apps).map(({ stage, apps: list }) => (
                <section key={stage} className={styles.field} aria-labelledby={`stage-${stage}`}>
                  <h2 id={`stage-${stage}`}>{stageHeading(stage)}</h2>
                  <p>{FIELDS[stage]}</p>
                  <ul className={styles.apps}>
                    {list.map((app) => (
                      <li key={app.id}>
                        <AppRow app={app} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <Alert kind="warning" title="The apps can’t be shown right now">
              Try again in a moment.
            </Alert>
          )}
        </section>
      </main>
    </>
  );
}
