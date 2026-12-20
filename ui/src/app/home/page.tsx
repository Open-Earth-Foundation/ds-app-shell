import { DsAppTile, DsIcon } from "@open-earth-foundation/ds-app-sdk/react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert, Badge, Button, KeyFigure } from "@/components/gds";
import { ShellTopBar } from "@/components/ShellTopBar";
import { getMe, groupByStage, listApps, pageViewer, type ShellApp, type Stage, stageHeading } from "@/lib/api";
import { ds } from "@/lib/ds";
import { myWarehouseInventories, type WarehouseInventory } from "@/lib/records";
import styles from "./home.module.css";

export const metadata: Metadata = { title: "Home" };

// The fields of the journey, as in the Prototype Lab's frame v2.
const FIELDS: Record<Stage, string> = {
  Plan: "Dedicated tools to design your city’s climate action.",
  Implement: "Bring your city’s plan into action.",
  Monitor: "Track your progress and show it to the world.",
  Report: "Report on your climate action progress.",
  "Across the journey": "Guidance for every step.",
  Other: "Apps that don’t belong to one step of the journey.",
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

const tonnes = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** The person's Ready to Report inventories, as the data warehouse has them (its marts). */
function FromTheWarehouse({ inventories, apps }: { inventories: WarehouseInventory[] | null; apps: ShellApp[] }) {
  return (
    <section className={styles.section} aria-labelledby="warehouse">
      <p className="kicker" id="warehouse">
        From the data warehouse
      </p>
      {inventories === null ? (
        <p className="muted">The data warehouse can’t be reached right now.</p>
      ) : inventories.length === 0 ? (
        <p className="muted">Nothing yet. When an inventory is Ready to Report in an app, it shows here.</p>
      ) : (
        <ul className={styles.figures}>
          {inventories.map((inventory) => {
            const change =
              inventory.previousTotal && inventory.previousTotal > 0
                ? ((inventory.total - inventory.previousTotal) / inventory.previousTotal) * 100
                : null;
            const appName = apps.find((app) => app.id === inventory.app)?.name ?? inventory.app;
            return (
              <li key={`${inventory.app}-${inventory.inventoryId}`} className={styles.figure}>
                <KeyFigure
                  label={`${inventory.city} ${inventory.year} inventory`}
                  value={tonnes.format(inventory.total)}
                  unit="t CO₂e"
                  delta={
                    change === null
                      ? undefined
                      : `${change < 0 ? "−" : "+"}${percent.format(Math.abs(change))} % vs ${inventory.year - 1}`
                  }
                  deltaTone={change === null ? undefined : change < 0 ? "good" : change > 0 ? "bad" : "neutral"}
                  provenance={`Ready to Report in ${appName}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

async function Home() {
  const session = await ds.getSession();
  if (!session) redirect("/");
  const [apps, me, inventories] = await Promise.all([
    listApps().catch(() => null),
    getMe(session.accessToken).catch(() => null),
    myWarehouseInventories(session.accessToken),
  ]);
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
        <FromTheWarehouse inventories={inventories} apps={apps ?? []} />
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
