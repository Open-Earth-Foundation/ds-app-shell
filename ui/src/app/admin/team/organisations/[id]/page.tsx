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
} from "@/components/gds";
import { ShellLoading } from "@/components/ShellFrame";
import { ApiError, getOrganisationTeam, type OrganisationTeam, type ShellApp } from "@/lib/api";
import { Changes } from "../../Changes";
import { InvitationActions } from "../../InvitationActions";
import { InviteDialog } from "../../InviteDialog";
import { loadTeam } from "../../load";
import { MemberActions } from "../../MemberActions";
import { TeamFrame } from "../../TeamFrame";
import styles from "../../team.module.css";
import { onDay, personName, ROLE_NAME } from "../../words";

export const metadata: Metadata = { title: "A network’s team" };

export default function OrganisationTeamPage({ params }: PageProps<"/admin/team/organisations/[id]">) {
  return (
    <Suspense fallback={<ShellLoading>Loading the team…</ShellLoading>}>
      <Organisation params={params} />
    </Suspense>
  );
}

async function Organisation({ params }: { params: PageProps<"/admin/team/organisations/[id]">["params"] }) {
  const [{ id }, { token, viewer, apps, overview }] = await Promise.all([params, loadTeam()]);
  const team =
    overview && !viewer.actor
      ? await getOrganisationTeam(token, id).catch((error: unknown) =>
          error instanceof ApiError && error.status === 404 ? "missing" : null,
        )
      : null;
  return (
    <TeamFrame viewer={viewer} apps={apps} overview={overview} current={id}>
      {team === "missing" ? (
        <Alert kind="info" title="This network isn’t yours to see">
          Choose one from the list.
        </Alert>
      ) : team === null ? (
        <Alert kind="warning" title="This team can’t be shown right now">
          Try again in a moment.
        </Alert>
      ) : (
        <OrganisationView team={team} apps={apps} />
      )}
    </TeamFrame>
  );
}

function OrganisationView({ team, apps }: { team: OrganisationTeam; apps: ShellApp[] }) {
  const { organisation, can } = team;
  const roles = ["support-group-manager", "organisation-admin"] as const;
  return (
    <div className={styles.city}>
      <header className={styles.cityHead}>
        <div className={styles.cityTitle}>
          <h2>{organisation.name}</h2>
          <span className={styles.hint}>City network</span>
        </div>
        {can.invite.length ? (
          <InviteDialog
            scope={{ kind: "organisation", id: organisation.id, name: organisation.name }}
            roles={[...can.invite]}
            apps={[]}
          />
        ) : null}
      </header>

      <section className={styles.section} aria-labelledby="team-heading">
        <div className={styles.sectionHead}>
          <h3 id="team-heading">{organisation.name}’s staff</h3>
          <p className={styles.hint}>
            Support Group Managers invite and manage the teams of {organisation.name}’s cities, and approve or return their reports.
            Organisation Admins also add Support Group Managers. Only the Digital Service Tech Team adds Organisation Admins.
          </p>
        </div>
        <div className={styles.tableScroll}>
          <TableRoot>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Person</TableHeaderCell>
                <TableHeaderCell>Role</TableHeaderCell>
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
                    <Badge kind={member.role === "organisation-admin" ? "info" : "neutral"}>{ROLE_NAME[member.role]}</Badge>
                  </TableCell>
                  <TableCell className={styles.addedColumn}>
                    <span className={styles.added}>
                      <span>{onDay(member.since)}</span>
                      <span className={styles.hint}>
                        {member.addedBy ? `by ${personName(member.addedBy)}` : "by the Digital Service Tech Team"}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    {member.you ? null : (
                      <MemberActions
                        member={{
                          assignmentId: member.assignmentId,
                          name: personName(member.person),
                          role: member.role,
                          applications: [],
                        }}
                        scopeName={organisation.name}
                        roles={[...roles]}
                        canChangeRole={can.changeRole}
                        canSetApps={false}
                        canRemove={can.remove.includes(member.role as (typeof roles)[number])}
                        apps={[]}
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
                  <TableCell className={styles.addedColumn}>
                    <span className={styles.added}>
                      <span>{onDay(invitation.invitedAt)}</span>
                      <span className={styles.hint}>invited{invitation.invitedBy ? ` by ${personName(invitation.invitedBy)}` : ""}</span>
                    </span>
                  </TableCell>
                  <TableCell>
                    {can.invite.includes(invitation.role as (typeof roles)[number]) ? (
                      <InvitationActions id={invitation.id} email={invitation.email} />
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableRoot>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="cities-heading">
        <div className={styles.sectionHead}>
          <h3 id="cities-heading">{organisation.name}’s cities</h3>
          <p className={styles.hint}>
            Cities that belong to {organisation.name}. Adding cities and memberships is the Organisation Admin’s set-up, which these
            screens don’t build yet.
          </p>
        </div>
        {team.cities.length ? (
          <ul className={styles.people}>
            {team.cities.map((city) => (
              <li key={city.id}>
                <a href={`/admin/team/cities/${city.id}`} className={styles.cityLink}>
                  <b>{city.name}</b>
                  <span className={styles.hint}>{city.country}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No cities belong to {organisation.name} yet.</p>
        )}
      </section>

      <Changes changes={team.changes} apps={apps} scopeName={organisation.name} />
    </div>
  );
}
