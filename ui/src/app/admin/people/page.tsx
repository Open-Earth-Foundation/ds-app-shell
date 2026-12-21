import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Alert,
  Badge,
  Button,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow,
} from "@/components/gds";
import { ShellTopBar } from "@/components/ShellTopBar";
import { getMe, listApps, listPeople, pageViewer, type Person } from "@/lib/api";
import { ds } from "@/lib/ds";
import styles from "../apps/admin.module.css";
import { viewAs } from "./actions";

export const metadata: Metadata = { title: "View as someone" };

export default function PeoplePage({ searchParams }: PageProps<"/admin/people">) {
  return (
    <Suspense fallback={<p className="loading">Loading people…</p>}>
      <People searchParams={searchParams} />
    </Suspense>
  );
}

const lastVisit = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(iso)) + " UTC";

async function People({ searchParams }: { searchParams: PageProps<"/admin/people">["searchParams"] }) {
  const session = await ds.getSession();
  if (!session) redirect("/");
  const [apps, me, query] = await Promise.all([
    listApps().catch(() => null),
    getMe(session.accessToken).catch(() => null),
    searchParams,
  ]);
  const viewer = pageViewer(me, session.user);
  const people: Person[] | null = viewer.isAdmin ? await listPeople(session.accessToken).catch(() => null) : null;

  return (
    <>
      <ShellTopBar viewer={viewer} apps={apps ?? []} />
      <main id="main" className="page">
        <div className="page-head">
          <a className={styles.back} href="/home">
            Home
          </a>
          <h1>View as someone</h1>
          <p>
            See Digital Service as another person sees it: their home, their apps and their data. Read only, for 30
            minutes. Every view is recorded.
          </p>
        </div>
        {!viewer.isAdmin ? (
          viewer.actor ? (
            <Alert kind="info" title="You are viewing as someone already">
              Stop viewing first.
            </Alert>
          ) : (
            <Alert kind="info" title="Only the Digital Service Tech Team can view as someone">
              Ask the Tech Team if you need this.
            </Alert>
          )
        ) : people === null ? (
          <Alert kind="warning" title="People can’t be shown right now">
            Try again in a moment.
          </Alert>
        ) : (
          <section className={styles.list} aria-labelledby="people-heading">
            {query.failed ? (
              <Alert kind="critical" title="That view didn’t start">
                Try again, or choose someone else.
              </Alert>
            ) : null}
            <h2 id="people-heading">People who have signed in</h2>
            <TableRoot>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Person</TableHeaderCell>
                  <TableHeaderCell>Last visit</TableHeaderCell>
                  <TableHeaderCell>
                    <span className="visually-hidden">Actions</span>
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {people.map((person) => {
                  const you = person.sub === me?.sub;
                  const label = person.name || person.email || "Someone";
                  return (
                    <TableRow key={person.sub}>
                      <TableCell>
                        <span className={styles.personCell}>
                          <b>{label}</b>
                          {person.email && person.name ? <span className={styles.muted}>{person.email}</span> : null}
                        </span>
                      </TableCell>
                      <TableCell>{lastVisit(person.lastSeenAt)}</TableCell>
                      <TableCell>
                        {you ? (
                          <Badge kind="neutral">You</Badge>
                        ) : (
                          <form action={viewAs}>
                            <input type="hidden" name="sub" value={person.sub} />
                            <Button type="submit" variant="secondary" size="sm" aria-label={`View as ${label}`}>
                              View as
                            </Button>
                          </form>
                        )}
                        {person.isAdmin && !you ? (
                          <span className={styles.adminTag}>
                            <Badge kind="info">Tech Team admin</Badge>
                          </span>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </TableRoot>
          </section>
        )}
      </main>
    </>
  );
}
