import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge, Tag } from "@/components/gds";
import { ShellLoading } from "@/components/ShellFrame";
import { loadTeam } from "./load";
import { TeamFrame, YourRoles } from "./TeamFrame";
import styles from "./team.module.css";
import { appName, inOrder, ROLE_NAME } from "./words";

export const metadata: Metadata = { title: "Teams and roles" };

export default function TeamPage() {
  return (
    <Suspense fallback={<ShellLoading>Loading teams…</ShellLoading>}>
      <Team />
    </Suspense>
  );
}

/** Every city and network the signed-in person manages, as cards; or, for a City User, what they were given. */
async function Team() {
  const { viewer, apps, overview } = await loadTeam();
  return (
    <TeamFrame viewer={viewer} apps={apps} overview={overview} side={false}>
      {overview ? (
        <>
          {overview.cities.length || overview.organisations.length ? <YourRoles you={overview.you} /> : null}
          {overview.cities.length ? (
            <section className={styles.section} aria-labelledby="cities">
              <h2 id="cities">{overview.you.oefAdmin ? "Every city" : "The cities you manage"}</h2>
              <ul className={styles.cards}>
                {overview.cities.map((city) => (
                  <li key={city.id}>
                    <a className={styles.card} href={`/admin/team/cities/${city.id}`}>
                      <span className={styles.cardHead}>
                        <b>{city.name}</b>
                        <span className={styles.hint}>{city.country}</span>
                      </span>
                      <span className={styles.tags}>
                        {city.networks.length ? (
                          city.networks.map((network) => (
                            <Tag key={network.id} variant="subtle">
                              {network.name}
                            </Tag>
                          ))
                        ) : (
                          <Tag variant="outline">No network</Tag>
                        )}
                      </span>
                      <span className={styles.cardFoot}>
                        {city.members === 0 ? "No one yet" : city.members === 1 ? "1 person" : `${city.members} people`}
                        {city.invited ? <Badge kind="warning">{city.invited} invited</Badge> : null}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {overview.organisations.length ? (
            <section className={styles.section} aria-labelledby="networks">
              <h2 id="networks">Networks</h2>
              <ul className={styles.cards}>
                {overview.organisations.map((organisation) => (
                  <li key={organisation.id}>
                    <a className={styles.card} href={`/admin/team/organisations/${organisation.id}`}>
                      <span className={styles.cardHead}>
                        <b>{organisation.name}</b>
                        <span className={styles.hint}>City network</span>
                      </span>
                      <span className={styles.cardFoot}>
                        {organisation.members === 1 ? "1 person" : `${organisation.members} people`}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {overview.cities.length === 0 && overview.organisations.length === 0 ? (
            <section className={styles.section} aria-labelledby="yours">
              <h2 id="yours">Your access</h2>
              {overview.you.roles.length ? (
                <ul className={styles.access}>
                  {overview.you.roles.map((each) => (
                    <li key={`${each.role}-${each.scope.id}`}>
                      <b>
                        {ROLE_NAME[each.role]} of {each.scope.name}
                      </b>
                      {each.role === "city-user" ? (
                        <span>
                          {each.applications.length
                            ? `You edit ${inOrder(each.applications).map((id) => appName(apps, id)).join(", ")}, and view the report.`
                            : "You view the report. Your City Manager chooses the apps you edit."}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.hint}>You have no role in a city or a network yet. When someone invites you, it shows here.</p>
              )}
            </section>
          ) : null}
        </>
      ) : null}
    </TeamFrame>
  );
}
