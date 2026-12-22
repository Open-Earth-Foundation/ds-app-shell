import type { Metadata } from "next";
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
  Tag,
} from "@/components/gds";
import { ShellLoading } from "@/components/ShellFrame";
import { ApiError, type CityTeam, getCityTeam, PLAN_APPS, type PlanApp, type ShellApp } from "@/lib/api";
import { Changes } from "../../Changes";
import { InvitationActions } from "../../InvitationActions";
import { InviteDialog } from "../../InviteDialog";
import { loadTeam } from "../../load";
import { MemberActions } from "../../MemberActions";
import { StageViewers } from "../../StageViewers";
import { TeamFrame } from "../../TeamFrame";
import styles from "../../team.module.css";
import { appName, howItReports, inOrder, onDay, personName, ROLE_NAME } from "../../words";

export const metadata: Metadata = { title: "A city’s team" };

export default function CityTeamPage({ params }: PageProps<"/admin/team/cities/[id]">) {
  return (
    <Suspense fallback={<ShellLoading>Loading the team…</ShellLoading>}>
      <City params={params} />
    </Suspense>
  );
}

async function City({ params }: { params: PageProps<"/admin/team/cities/[id]">["params"] }) {
  const [{ id }, { token, viewer, apps, overview }] = await Promise.all([params, loadTeam()]);
  const team =
    overview && !viewer.actor
      ? await getCityTeam(token, id).catch((error: unknown) => (error instanceof ApiError && error.status === 404 ? "missing" : null))
      : null;
  return (
    <TeamFrame viewer={viewer} apps={apps} overview={overview} current={id}>
      {team === "missing" ? (
        <Alert kind="info" title="This city isn’t yours to manage">
          Choose a city from the list.
        </Alert>
      ) : team === null ? (
        <Alert kind="warning" title="This team can’t be shown right now">
          Try again in a moment.
        </Alert>
      ) : (
        <CityView team={team} apps={apps} />
      )}
    </TeamFrame>
  );
}

function AppTags({ ids, apps, everything }: { ids: PlanApp[]; apps: ShellApp[]; everything: boolean }) {
  if (everything) return <span className={styles.hint}>Every app</span>;
  return (
    <span className={styles.tags}>
      {inOrder(ids).map((id) => (
        <Tag key={id} variant="subtle">
          {appName(apps, id)}
        </Tag>
      ))}
      <Tag variant="outline">Report: view</Tag>
    </span>
  );
}

function CityView({ team, apps }: { team: CityTeam; apps: ShellApp[] }) {
  const { city, can } = team;
  const planApps = PLAN_APPS.map((id) => ({ id, name: appName(apps, id) }));
  const roleOptions = can.changeRole ? (["city-manager", "city-user"] as const) : [];
  const empty = team.members.length === 0 && team.invitations.length === 0;
  return (
    <div className={styles.city}>
      <header className={styles.cityHead}>
        <div className={styles.cityTitle}>
          <h2>{city.name}</h2>
          <span className={styles.hint}>{city.country}</span>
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
        </div>
        {can.invite.length ? (
          <InviteDialog scope={{ kind: "city", id: city.id, name: city.name }} roles={[...can.invite]} apps={planApps} />
        ) : null}
      </header>

      <dl className={styles.facts} aria-label={`How ${city.name}’s work is reviewed`}>
        {howItReports(city.networks).map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.text}</dd>
          </div>
        ))}
      </dl>

      <section className={styles.section} aria-labelledby="team-heading">
        <div className={styles.sectionHead}>
          <h3 id="team-heading">{city.name}’s team</h3>
          <p className={styles.hint}>
            One role per person in each city. A City Manager has every app; a City User edits the apps chosen for them, and everyone
            in the team can view the report.
          </p>
        </div>
        {empty ? (
          <p className={styles.empty}>
            No one has a role in {city.name} yet. Invite the city’s first City Manager: they invite the rest of the team.
          </p>
        ) : (
          <div className={styles.tableScroll}>
            <TableRoot>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Person</TableHeaderCell>
                  <TableHeaderCell>Role</TableHeaderCell>
                  <TableHeaderCell>Apps</TableHeaderCell>
                  <TableHeaderCell className={styles.addedColumn}>Added</TableHeaderCell>
                  <TableHeaderCell>
                    <span className="visually-hidden">Actions</span>
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {team.members.map((member) => (
                  <TableRow key={member.assignmentId}>
                    <TableCell>
                      <span className={styles.person}>
                        <b>
                          {personName(member.person)}
                          {member.you ? (
                            <>
                              {" "}
                              <Badge kind="neutral">You</Badge>
                            </>
                          ) : null}
                        </b>
                        {member.person.name && member.person.email ? <span className={styles.hint}>{member.person.email}</span> : null}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge kind={member.role === "city-manager" ? "info" : "neutral"}>{ROLE_NAME[member.role]}</Badge>
                    </TableCell>
                    <TableCell>
                      <AppTags ids={member.applications} apps={apps} everything={member.role === "city-manager"} />
                    </TableCell>
                    <TableCell className={styles.addedColumn}>
                      <span className={styles.added}>
                        <span>{onDay(member.since)}</span>
                        {member.addedBy ? <span className={styles.hint}>by {personName(member.addedBy)}</span> : null}
                      </span>
                    </TableCell>
                    <TableCell>
                      {member.you ? null : (
                        <MemberActions
                          member={{
                            assignmentId: member.assignmentId,
                            name: personName(member.person),
                            role: member.role,
                            applications: member.applications,
                          }}
                          scopeName={city.name}
                          roles={[...roleOptions]}
                          canChangeRole={can.changeRole}
                          canSetApps={can.setApps}
                          canRemove={can.remove}
                          apps={planApps}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {team.invitations.map((invitation) => (
                  <TableRow key={invitation.id}>
                    <TableCell>
                      <span className={styles.person}>
                        <b>{invitation.email}</b>
                        <span className={styles.hint}>Hasn’t signed in yet</span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className={styles.tags}>
                        <Badge kind="warning">Invited</Badge>
                        <span>{ROLE_NAME[invitation.role]}</span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <AppTags ids={invitation.applications} apps={apps} everything={invitation.role === "city-manager"} />
                    </TableCell>
                    <TableCell className={styles.addedColumn}>
                      <span className={styles.added}>
                        <span>{onDay(invitation.invitedAt)}</span>
                        <span className={styles.hint}>invited{invitation.invitedBy ? ` by ${personName(invitation.invitedBy)}` : ""}</span>
                      </span>
                    </TableCell>
                    <TableCell>
                      {can.invite.includes(invitation.role as "city-manager" | "city-user") ? (
                        <InvitationActions id={invitation.id} email={invitation.email} />
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </TableRoot>
          </div>
        )}
      </section>

      <section className={styles.section} aria-labelledby="stages-heading">
        <div className={styles.sectionHead}>
          <h3 id="stages-heading">Who sees {city.name}’s stages</h3>
          <p className={styles.hint}>
            A City Manager can let a named Support Group Manager see the stage of each Plan product, Draft or Ready to Report, and
            stop it at any time. They see {city.name} in their city switcher: no data, no download. Without this, Support Group
            Managers see the city’s work only once it submits its report.
          </p>
        </div>
        <StageViewers
          cityId={city.id}
          cityName={city.name}
          viewers={team.stageViewers}
          candidates={team.stageViewerCandidates}
          canManage={can.manageStageViewers}
        />
      </section>

      <section className={styles.section} aria-labelledby="support-heading">
        <div className={styles.sectionHead}>
          <h3 id="support-heading">Who supports {city.name}</h3>
          <p className={styles.hint}>
            The staff of {city.name}’s networks. They can invite and manage its team, and see its data once it submits its report, in
            Report.
          </p>
        </div>
        {team.supporters.length ? (
          <ul className={styles.people}>
            {team.supporters.map((supporter) => (
              <li key={`${supporter.organisation.id}-${supporter.person.sub}`}>
                <span className={styles.person}>
                  <b>{personName(supporter.person)}</b>
                  <span className={styles.hint}>
                    {ROLE_NAME[supporter.role]}, {supporter.organisation.name}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>
            {city.networks.length
              ? `No one supports ${city.name} for its networks yet.`
              : `${city.name} belongs to no network, so no network staff support it. The Digital Service Tech Team does.`}
          </p>
        )}
      </section>

      <Changes changes={team.changes} apps={apps} scopeName={city.name} />
    </div>
  );
}
