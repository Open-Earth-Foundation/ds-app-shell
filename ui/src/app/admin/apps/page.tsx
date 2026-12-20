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
import { getMe, listApps } from "@/lib/api";
import { ds } from "@/lib/ds";
import styles from "./admin.module.css";
import { AppActions } from "./AppActions";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Apps" };

export default function AdminAppsPage() {
  return (
    <Suspense fallback={<p className="loading">Loading the apps…</p>}>
      <AdminApps />
    </Suspense>
  );
}

async function AdminApps() {
  const session = await ds.getSession();
  if (!session) redirect("/");
  const [apps, me] = await Promise.all([listApps().catch(() => null), getMe(session.accessToken).catch(() => null)]);

  return (
    <>
      <ShellTopBar session={session} apps={apps ?? []} />
      <main id="main" className="page">
        <div className="page-head">
          <a className={styles.back} href="/home">
            Home
          </a>
          <h1>Apps</h1>
          <p>The apps of Digital Service, as everyone sees them on their home and in the apps menu.</p>
        </div>
        {!me?.isAdmin ? (
          <Alert kind="info" title="Only OEF admins can manage apps">
            Ask an OEF admin to add or change an app.
          </Alert>
        ) : (
          <>
            <RegisterForm />
            {apps ? (
              <section className={styles.list} aria-labelledby="installed-heading">
                <h2 id="installed-heading">Installed apps</h2>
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
                        <TableCell>{app.stage}</TableCell>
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
                          <AppActions app={{ id: app.id, name: app.name, status: app.status, entryUrl: app.entryUrl }} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </TableRoot>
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
