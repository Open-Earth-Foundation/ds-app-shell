import { DsAppTile } from "@open-earth-foundation/ds-app-sdk/react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Alert,
  Badge,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow,
} from "@/components/gds";
import { ShellTopBar } from "@/components/ShellTopBar";
import { getMe, getReviewQueue, listApps, pageViewer, STAGES } from "@/lib/api";
import { ds } from "@/lib/ds";
import styles from "./admin.module.css";
import { AppActions } from "./AppActions";
import { RegisterForm } from "./RegisterForm";
import { ReviewQueue } from "./ReviewQueue";
import { StepForm } from "./StepForm";

export const metadata: Metadata = { title: "Apps" };

export default function AdminAppsPage({ searchParams }: PageProps<"/admin/apps">) {
  return (
    <Suspense fallback={<p className="loading">Loading the apps…</p>}>
      <AdminApps searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminApps({ searchParams }: { searchParams: PageProps<"/admin/apps">["searchParams"] }) {
  const session = await ds.getSession();
  if (!session) redirect("/");
  const [apps, me, query] = await Promise.all([
    listApps().catch(() => null),
    getMe(session.accessToken).catch(() => null),
    searchParams,
  ]);
  // What an action that redirects here says it did.
  const one = (key: string) => (typeof query[key] === "string" ? query[key] : null);
  const [removed, approved, declined, takenDown] = [one("removed"), one("approved"), one("declined"), one("taken-down")];
  const stage = STAGES.find((each) => each === one("stage"));
  const viewer = pageViewer(me, session.user);
  const queue = viewer.isAdmin ? await getReviewQueue(session.accessToken).catch(() => null) : null;
  // Apps a developer put on the home come off it with "Take down", not "Remove".
  const fromDeveloper = (app: { id: string; oidcClientId: string }) =>
    (queue?.published ?? []).some(
      (request) => request.appId === app.id && request.clientId.toLowerCase() === app.oidcClientId.toLowerCase(),
    );

  return (
    <>
      <ShellTopBar viewer={viewer} apps={apps ?? []} />
      <main id="main" className="page">
        <div className="page-head">
          <a className={styles.back} href="/home">
            Home
          </a>
          <h1>Apps</h1>
          <p>The apps of Digital Service, as everyone sees them on their home and in the apps menu.</p>
        </div>
        {!viewer.isAdmin ? (
          viewer.actor ? (
            <Alert kind="info" title="You are viewing as someone, which is read only">
              Stop viewing to manage apps.
            </Alert>
          ) : (
            <Alert kind="info" title="Only the Digital Service Tech Team can manage apps">
              Ask the Tech Team to add or change an app.
            </Alert>
          )
        ) : (
          <>
            {removed ? (
              <Alert kind="good" title={`${removed} is removed. It is no longer on the home.`} />
            ) : null}
            {approved ? (
              <Alert kind="good" title={`${approved} is on the home now${stage ? `, under ${stage}` : ""}.`}>
                Everyone can sign in to it, and its developer is approved: their next apps go on the home at once.
              </Alert>
            ) : null}
            {declined ? <Alert kind="good" title={`${declined} is declined. Its developer sees your reason.`} /> : null}
            {takenDown ? (
              <Alert kind="good" title={`${takenDown} is off the home and back in testing.`}>
                Its developer sees your reason and can ask again.
              </Alert>
            ) : null}
            {queue ? (
              <ReviewQueue queue={queue} />
            ) : (
              <Alert kind="warning" title="The apps waiting for review can’t be shown right now">
                Try again in a moment.
              </Alert>
            )}
            <RegisterForm />
            {apps ? (
              <section className={styles.list} aria-labelledby="installed-heading">
                <h2 id="installed-heading">Installed apps</h2>
                <div className={styles.tableScroll}>
                  <TableRoot>
                    <TableHead>
                      <TableRow>
                        <TableHeaderCell>App</TableHeaderCell>
                        <TableHeaderCell>Step</TableHeaderCell>
                        <TableHeaderCell>Status</TableHeaderCell>
                        <TableHeaderCell>Added</TableHeaderCell>
                        <TableHeaderCell>Version</TableHeaderCell>
                        <TableHeaderCell>
                          <span className="visually-hidden">Actions</span>
                        </TableHeaderCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {apps.map((app) => (
                        <TableRow key={app.id}>
                          <TableCell>
                            <span className={styles.appCell}>
                              <DsAppTile name={app.name} icon={app.icon} />
                              <span>
                                <b>{app.name}</b>
                                <span className={styles.muted}>
                                  {app.ownerSquad} · <code>{app.id}</code>
                                </span>
                              </span>
                            </span>
                          </TableCell>
                          <TableCell>
                            <StepForm app={{ id: app.id, name: app.name, stage: app.stage }} />
                          </TableCell>
                          <TableCell>
                            {app.status === "live" ? <Badge kind="good">Live</Badge> : <Badge kind="neutral">In design</Badge>}
                          </TableCell>
                          <TableCell>
                            {app.source === "manifest" ? (
                              <span className={styles.added}>
                                From its manifest
                                {app.manifestUrl ? <span className={styles.muted}>{app.manifestUrl}</span> : null}
                              </span>
                            ) : (
                              "With Digital Service"
                            )}
                          </TableCell>
                          <TableCell>{app.version}</TableCell>
                          <TableCell>
                            <AppActions
                              app={{ id: app.id, name: app.name, status: app.status, entryUrl: app.entryUrl }}
                              fromDeveloper={fromDeveloper(app)}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </TableRoot>
                </div>
              </section>
            ) : (
              <Alert kind="warning" title="The apps can’t be shown right now">
                Try again in a moment.
              </Alert>
            )}
          </>
        )}
      </main>
    </>
  );
}
