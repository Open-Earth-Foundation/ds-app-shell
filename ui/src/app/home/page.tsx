import { DsAppTile, DsIcon } from "@open-earth-foundation/ds-app-sdk/react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert, Badge, Button, KeyFigure } from "@/components/gds";
import { ShellFrame, ShellLoading } from "@/components/ShellFrame";
import { getMe, getTeam, groupByStage, listApps, pageViewer, type ShellApp, STAGE_TEXT, type Stage, stageHeading } from "@/lib/api";
import { ds } from "@/lib/ds";
import { myWarehouseInventories, type WarehouseInventory } from "@/lib/records";
import styles from "./home.module.css";

export const metadata: Metadata = { title: "Home" };

/** An id for a step's heading: "Across the journey" has spaces, which an id can't. */
const stageId = (stage: Stage) => `stage-${stage.toLowerCase().replaceAll(" ", "-")}`;

export default function HomePage() {
  return (
    <Suspense fallback={<ShellLoading>Loading your home…</ShellLoading>}>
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
  // Nothing Ready to Report yet: the home starts with the apps.
  if (inventories !== null && inventories.length === 0) return null;
  return (
    <section className={styles.section} aria-labelledby="warehouse">
      <p className="kicker" id="warehouse">
        From the data warehouse
      </p>
      {inventories === null ? (
        <p className="muted">The data warehouse can’t be reached right now.</p>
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
  // Teams and roles (the proposal for roles v1): the Tech Team, and anyone with
  // a role in a city or a network. After /me, which turns invitations into roles.
  const team =
    me && !me.viewingAs && !viewer.isAdmin ? await getTeam(session.accessToken).catch(() => null) : null;
  const managesTeams = viewer.isAdmin || Boolean(team?.you.roles.length);

  return (
    <ShellFrame viewer={viewer} apps={apps ?? []}>
      <div className="page-head page-head__row">
        <h1>{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
        {managesTeams ? (
          <div className={styles.adminActions}>
            {viewer.isAdmin ? (
              <Button variant="secondary" nativeButton={false} render={<a href="/admin/apps" className="button-link" role="link" />}>
                Manage apps
              </Button>
            ) : null}
            <Button variant="secondary" nativeButton={false} render={<a href="/admin/team" className="button-link" role="link" />}>
              Teams and roles
            </Button>
            {viewer.isAdmin ? (
              <Button variant="secondary" nativeButton={false} render={<a href="/admin/people" className="button-link" role="link" />}>
                View as someone
              </Button>
            ) : null}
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
              <section key={stage} className={styles.field} aria-labelledby={stageId(stage)}>
                <h2 id={stageId(stage)}>{stageHeading(stage)}</h2>
                <p>{STAGE_TEXT[stage]}</p>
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
    </ShellFrame>
  );
}
