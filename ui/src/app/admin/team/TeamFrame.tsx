import type { ReactNode } from "react";
import { AdminNav } from "@/components/AdminNav";
import { Alert, Banner, Tag } from "@/components/gds";
import { ShellFrame } from "@/components/ShellFrame";
import type { PageViewer, ShellApp, TeamOverview } from "@/lib/api";
import styles from "./team.module.css";
import { ROLE_NAME } from "./words";

/**
 * The team pages: the heading, the proposal banner, the cities and
 * organisations the signed-in person manages on the side, and the page.
 */
export function TeamFrame({
  viewer,
  apps,
  overview,
  current,
  side = true,
  children,
}: {
  viewer: PageViewer;
  apps: ShellApp[];
  overview: TeamOverview | null;
  current?: string;
  /** The overview shows the same cities as cards, so it has no side list. */
  side?: boolean;
  children: ReactNode;
}) {
  return (
    <ShellFrame viewer={viewer} apps={apps}>
      <div className="page-head">
        <a className={styles.back} href="/home">
          Home
        </a>
        <h1>Teams and roles</h1>
        <p>Who can do what in each city, and in the networks that support cities. Every change is logged.</p>
      </div>
      {viewer.isAdmin ? <AdminNav current="/admin/team" /> : null}
      <Banner
        variant="subtle"
        size="small"
        className={styles.proposal}
        tag={<Tag variant="dashed">Proposal</Tag>}
        title="Roles v1 starts in January. Try these screens and say what you think."
        description="Built from the MVP proposal for roles, permissions and stages (18 December 2026). Changes here are saved and logged, but the apps don’t use these roles yet."
      />
      {viewer.actor ? (
        <Alert kind="info" title="You are viewing as someone, which is read only">
          Stop viewing to see and manage teams.
        </Alert>
      ) : overview === null ? (
        <Alert kind="warning" title="Teams can’t be shown right now">
          Try again in a moment.
        </Alert>
      ) : (
        <div className={side ? styles.layout : undefined}>
          {side ? <Side overview={overview} current={current} /> : null}
          <div className={styles.content}>{children}</div>
        </div>
      )}
    </ShellFrame>
  );
}

/** The signed-in person's roles, in a box. */
export function YourRoles({ you }: { you: TeamOverview["you"] }) {
  return (
    <section className={styles.you} aria-labelledby="you-heading">
      <h2 id="you-heading" className="kicker">
        Your roles
      </h2>
      <ul>
        {you.oefAdmin ? (
          <li>
            <b>Digital Service Tech Team</b>
            <span>Every city and network</span>
          </li>
        ) : null}
        {you.roles.map((each) => (
          <li key={`${each.role}-${each.scope.id}`}>
            <b>{ROLE_NAME[each.role]}</b>
            <span>{each.scope.name}</span>
          </li>
        ))}
        {!you.oefAdmin && you.roles.length === 0 ? <li className={styles.hint}>None yet.</li> : null}
      </ul>
    </section>
  );
}

function Side({ overview, current }: { overview: TeamOverview; current?: string }) {
  const { you, cities, organisations } = overview;
  return (
    <nav aria-label="Teams" className={styles.side}>
      <YourRoles you={you} />
      {cities.length ? (
        <section aria-labelledby="cities-heading">
          <h2 id="cities-heading" className="kicker">
            Cities
          </h2>
          <ul className={styles.sideList}>
            {cities.map((city) => (
              <li key={city.id}>
                <a href={`/admin/team/cities/${city.id}`} aria-current={current === city.id ? "page" : undefined}>
                  <b>{city.name}</b>
                  <span>
                    {city.networks.length ? city.networks.map((network) => network.name).join(" and ") : "No network"}
                    {" · "}
                    {city.members === 0 ? "No one yet" : city.members === 1 ? "1 person" : `${city.members} people`}
                    {city.invited ? `, ${city.invited} invited` : ""}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {organisations.length ? (
        <section aria-labelledby="organisations-heading">
          <h2 id="organisations-heading" className="kicker">
            Networks
          </h2>
          <ul className={styles.sideList}>
            {organisations.map((organisation) => (
              <li key={organisation.id}>
                <a href={`/admin/team/organisations/${organisation.id}`} aria-current={current === organisation.id ? "page" : undefined}>
                  <b>{organisation.name}</b>
                  <span>{organisation.members === 1 ? "1 person" : `${organisation.members} people`}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </nav>
  );
}
