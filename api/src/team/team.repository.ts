import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import {
  appAccess,
  cityRecords,
  invitations,
  type InvitationRow,
  networkMemberships,
  organisations,
  type OrganisationRow,
  people,
  type PersonRow,
  roleAssignments,
  type RoleAssignmentRow,
  stageViewers,
  teamChanges,
  type TeamChangeRow,
} from '../db/schema.ts';
import type { Holding, PlanApp, Role } from './team.rules.ts';

export interface CityWithNetworks {
  id: string;
  name: string;
  country: string;
  networks: { id: string; name: string }[];
}

export interface MemberRow {
  assignment: RoleAssignmentRow;
  person: PersonRow;
  applications: PlanApp[];
}

export interface ChangeInput {
  actorSub: string | null;
  cityRecordId?: string | null;
  organisationId?: string | null;
  subjectSub?: string | null;
  subjectEmail?: string | null;
  action: string;
  detail?: Record<string, unknown>;
}

/** Where a role applies: a city or an organisation. */
export type Scope =
  | { kind: 'city'; id: string }
  | { kind: 'organisation'; id: string };

const inScope = (
  table: typeof roleAssignments | typeof invitations,
  scope: Scope,
) =>
  scope.kind === 'city'
    ? eq(table.cityRecordId, scope.id)
    : eq(table.organisationId, scope.id);

/**
 * Queries on cities, organisations, roles, invitations and their change log.
 * No rules here: see TeamService and team.rules.ts. Every change is written
 * with its log entry in one transaction.
 */
@Injectable()
export class TeamRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async holdings(sub: string): Promise<(Holding & { applications: PlanApp[] })[]> {
    const rows = await this.db
      .select({
        role: roleAssignments.role,
        cityRecordId: roleAssignments.cityRecordId,
        organisationId: roleAssignments.organisationId,
        applications: sql<PlanApp[]>`coalesce(array_agg(${appAccess.application} order by ${appAccess.application}) filter (where ${appAccess.application} is not null), '{}')`,
      })
      .from(roleAssignments)
      .leftJoin(appAccess, eq(appAccess.roleAssignmentId, roleAssignments.id))
      .where(eq(roleAssignments.personSub, sub))
      .groupBy(roleAssignments.id);
    return rows.map((row) => ({ ...row, role: row.role as Role }));
  }

  /** Every city with its networks, by name. Hundreds at most in the MVP. */
  async cities(): Promise<CityWithNetworks[]> {
    const [cityRows, memberships] = await Promise.all([
      this.db.select().from(cityRecords).orderBy(asc(cityRecords.name)),
      this.db
        .select({
          cityRecordId: networkMemberships.cityRecordId,
          id: organisations.id,
          name: organisations.name,
        })
        .from(networkMemberships)
        .innerJoin(
          organisations,
          eq(organisations.id, networkMemberships.organisationId),
        )
        .orderBy(asc(organisations.name)),
    ]);
    return cityRows.map((city) => ({
      id: city.id,
      name: city.name,
      country: city.country,
      networks: memberships
        .filter((membership) => membership.cityRecordId === city.id)
        .map(({ id, name }) => ({ id, name })),
    }));
  }

  async city(id: string): Promise<CityWithNetworks | null> {
    return (await this.cities()).find((city) => city.id === id) ?? null;
  }

  organisations(): Promise<OrganisationRow[]> {
    return this.db.select().from(organisations).orderBy(asc(organisations.name));
  }

  async organisation(id: string): Promise<OrganisationRow | null> {
    const [row] = await this.db
      .select()
      .from(organisations)
      .where(eq(organisations.id, id));
    return row ?? null;
  }

  /** People holding a role, per city and per organisation; pending invitations per city. */
  async counts(): Promise<{
    membersByCity: Map<string, number>;
    invitedByCity: Map<string, number>;
    membersByOrganisation: Map<string, number>;
  }> {
    const [members, invited] = await Promise.all([
      this.db
        .select({
          cityRecordId: roleAssignments.cityRecordId,
          organisationId: roleAssignments.organisationId,
          count: sql<number>`count(*)::int`,
        })
        .from(roleAssignments)
        .groupBy(roleAssignments.cityRecordId, roleAssignments.organisationId),
      this.db
        .select({
          cityRecordId: invitations.cityRecordId,
          count: sql<number>`count(*)::int`,
        })
        .from(invitations)
        .where(
          and(eq(invitations.status, 'pending'), isNotNull(invitations.cityRecordId)),
        )
        .groupBy(invitations.cityRecordId),
    ]);
    const membersByCity = new Map<string, number>();
    const membersByOrganisation = new Map<string, number>();
    for (const row of members) {
      if (row.cityRecordId) membersByCity.set(row.cityRecordId, row.count);
      if (row.organisationId)
        membersByOrganisation.set(row.organisationId, row.count);
    }
    return {
      membersByCity,
      invitedByCity: new Map(
        invited.map((row) => [row.cityRecordId!, row.count] as const),
      ),
      membersByOrganisation,
    };
  }

  /** The people holding a role in a city or an organisation, with a City User's apps. */
  async members(scope: Scope): Promise<MemberRow[]> {
    const rows = await this.db
      .select({
        assignment: roleAssignments,
        person: people,
        applications: sql<PlanApp[]>`coalesce(array_agg(${appAccess.application} order by ${appAccess.application}) filter (where ${appAccess.application} is not null), '{}')`,
      })
      .from(roleAssignments)
      .innerJoin(people, eq(people.sub, roleAssignments.personSub))
      .leftJoin(appAccess, eq(appAccess.roleAssignmentId, roleAssignments.id))
      .where(inScope(roleAssignments, scope))
      .groupBy(roleAssignments.id, people.sub)
      .orderBy(
        // City Managers and Organisation Admins first, then by name.
        sql`case ${roleAssignments.role} when 'city-manager' then 0 when 'organisation-admin' then 0 else 1 end`,
        sql`${people.name} asc nulls last`,
      );
    return rows;
  }

  pendingInvitations(scope: Scope): Promise<InvitationRow[]> {
    return this.db
      .select()
      .from(invitations)
      .where(and(inScope(invitations, scope), eq(invitations.status, 'pending')))
      .orderBy(desc(invitations.createdAt));
  }

  async assignment(id: string): Promise<RoleAssignmentRow | null> {
    const [row] = await this.db
      .select()
      .from(roleAssignments)
      .where(eq(roleAssignments.id, id));
    return row ?? null;
  }

  async invitation(id: string): Promise<InvitationRow | null> {
    const [row] = await this.db
      .select()
      .from(invitations)
      .where(eq(invitations.id, id));
    return row ?? null;
  }

  /** Whether someone who has signed in with this email already holds a role in the scope. */
  async emailHoldsRole(email: string, scope: Scope): Promise<boolean> {
    const [row] = await this.db
      .select({ id: roleAssignments.id })
      .from(roleAssignments)
      .innerJoin(people, eq(people.sub, roleAssignments.personSub))
      .where(and(sql`lower(${people.email}) = ${email}`, inScope(roleAssignments, scope)))
      .limit(1);
    return Boolean(row);
  }

  /** Support Group Managers and Organisation Admins of these organisations. */
  supporters(organisationIds: string[]) {
    if (organisationIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        role: roleAssignments.role,
        person: people,
        organisation: { id: organisations.id, name: organisations.name },
      })
      .from(roleAssignments)
      .innerJoin(people, eq(people.sub, roleAssignments.personSub))
      .innerJoin(organisations, eq(organisations.id, roleAssignments.organisationId))
      .where(inArray(roleAssignments.organisationId, organisationIds))
      .orderBy(asc(organisations.name), sql`${people.name} asc nulls last`);
  }

  stageViewers(cityRecordId: string) {
    return this.db
      .select({ viewer: stageViewers, person: people })
      .from(stageViewers)
      .innerJoin(people, eq(people.sub, stageViewers.personSub))
      .where(eq(stageViewers.cityRecordId, cityRecordId))
      .orderBy(asc(stageViewers.addedAt));
  }

  /** The city records that are members of an organisation (a network). */
  citiesOf(organisationId: string) {
    return this.db
      .select({ id: cityRecords.id, name: cityRecords.name, country: cityRecords.country })
      .from(networkMemberships)
      .innerJoin(cityRecords, eq(cityRecords.id, networkMemberships.cityRecordId))
      .where(eq(networkMemberships.organisationId, organisationId))
      .orderBy(asc(cityRecords.name));
  }

  /** The latest changes in a scope, newest first. */
  changes(scope: Scope, limit = 50): Promise<TeamChangeRow[]> {
    return this.db
      .select()
      .from(teamChanges)
      .where(
        scope.kind === 'city'
          ? eq(teamChanges.cityRecordId, scope.id)
          : eq(teamChanges.organisationId, scope.id),
      )
      .orderBy(desc(teamChanges.at))
      .limit(limit);
  }

  /** The people with these subs or emails, to name who did what. */
  async peopleBy(subs: string[], emails: string[]): Promise<PersonRow[]> {
    const lower = [...new Set(emails.map((email) => email.toLowerCase()))];
    if (subs.length === 0 && lower.length === 0) return [];
    return this.db
      .select()
      .from(people)
      .where(
        or(
          inArray(people.sub, subs),
          inArray(sql`lower(${people.email})`, lower),
        ),
      );
  }

  async person(sub: string): Promise<PersonRow | null> {
    const [row] = await this.db.select().from(people).where(eq(people.sub, sub));
    return row ?? null;
  }

  // ---- Changes, each with its log entry

  /** Throws a unique violation when the email has an invitation waiting in the scope. */
  async invite(
    invitation: {
      email: string;
      role: Role;
      scope: Scope;
      applications: PlanApp[];
      createdBy: string;
    },
    change: ChangeInput,
  ): Promise<InvitationRow> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(invitations)
        .values({
          email: invitation.email,
          role: invitation.role,
          cityRecordId: invitation.scope.kind === 'city' ? invitation.scope.id : null,
          organisationId:
            invitation.scope.kind === 'organisation' ? invitation.scope.id : null,
          applications: invitation.applications,
          createdBy: invitation.createdBy,
        })
        .returning();
      await tx.insert(teamChanges).values(change);
      return row;
    });
  }

  /** Withdraws a pending invitation. Null when it isn't pending any more. */
  async withdraw(id: string, change: ChangeInput): Promise<InvitationRow | null> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(invitations)
        .set({ status: 'withdrawn', closedAt: sql`now()` })
        .where(and(eq(invitations.id, id), eq(invitations.status, 'pending')))
        .returning();
      if (!row) return null;
      await tx.insert(teamChanges).values(change);
      return row;
    });
  }

  /**
   * Changes a role and, for a City User, their apps. Null when the role
   * assignment is gone. A City Manager's app rows are removed: they have every app.
   */
  async change(
    id: string,
    set: { role?: Role; applications?: PlanApp[] },
    by: string,
    changes: ChangeInput[],
  ): Promise<RoleAssignmentRow | null> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(roleAssignments)
        .set({ ...(set.role ? { role: set.role } : {}), updatedAt: sql`now()` })
        .where(eq(roleAssignments.id, id))
        .returning();
      if (!row) return null;
      if (set.applications !== undefined || row.role !== 'city-user') {
        await tx.delete(appAccess).where(eq(appAccess.roleAssignmentId, id));
      }
      if (row.role === 'city-user' && set.applications?.length) {
        await tx.insert(appAccess).values(
          set.applications.map((application) => ({
            roleAssignmentId: id,
            application,
            createdBy: by,
          })),
        );
      }
      if (changes.length) await tx.insert(teamChanges).values(changes);
      return row;
    });
  }

  /** Takes a role away. False when it was already gone. */
  async remove(id: string, change: ChangeInput): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .delete(roleAssignments)
        .where(eq(roleAssignments.id, id))
        .returning({ id: roleAssignments.id });
      if (!row) return false;
      await tx.insert(teamChanges).values(change);
      return true;
    });
  }

  /** False when they could already see the stages. */
  async addStageViewer(
    cityRecordId: string,
    personSub: string,
    addedBy: string,
    change: ChangeInput,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const added = await tx
        .insert(stageViewers)
        .values({ cityRecordId, personSub, addedBy })
        .onConflictDoNothing()
        .returning({ personSub: stageViewers.personSub });
      if (!added.length) return false;
      await tx.insert(teamChanges).values(change);
      return true;
    });
  }

  /** False when they couldn't see the stages. */
  async removeStageViewer(
    cityRecordId: string,
    personSub: string,
    change: ChangeInput,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const removed = await tx
        .delete(stageViewers)
        .where(
          and(
            eq(stageViewers.cityRecordId, cityRecordId),
            eq(stageViewers.personSub, personSub),
          ),
        )
        .returning({ personSub: stageViewers.personSub });
      if (!removed.length) return false;
      await tx.insert(teamChanges).values(change);
      return true;
    });
  }

  /**
   * Accepts the invitations waiting for this email: each becomes a role, with
   * the apps chosen when inviting. Where the person already has a role in that
   * scope, the invitation closes and the role stays as it is.
   */
  async acceptInvitations(person: { sub: string; email: string }): Promise<number> {
    return this.db.transaction(async (tx) => {
      const waiting = await tx
        .select()
        .from(invitations)
        .where(
          and(
            eq(invitations.email, person.email.toLowerCase()),
            eq(invitations.status, 'pending'),
          ),
        )
        .for('update');
      let accepted = 0;
      for (const invitation of waiting) {
        const [assignment] = await tx
          .insert(roleAssignments)
          .values({
            personSub: person.sub,
            role: invitation.role,
            cityRecordId: invitation.cityRecordId,
            organisationId: invitation.organisationId,
            createdBy: invitation.createdBy,
          })
          .onConflictDoNothing()
          .returning();
        if (assignment && invitation.role === 'city-user' && invitation.applications.length) {
          await tx.insert(appAccess).values(
            invitation.applications.map((application) => ({
              roleAssignmentId: assignment.id,
              application,
              createdBy: invitation.createdBy,
            })),
          );
        }
        await tx
          .update(invitations)
          .set({
            status: 'accepted',
            closedAt: sql`now()`,
            roleAssignmentId: assignment?.id ?? null,
          })
          .where(eq(invitations.id, invitation.id));
        if (assignment) {
          accepted += 1;
          await tx.insert(teamChanges).values({
            actorSub: null,
            cityRecordId: invitation.cityRecordId,
            organisationId: invitation.organisationId,
            subjectSub: person.sub,
            subjectEmail: person.email,
            action: 'invitation-accepted',
            detail: { role: invitation.role },
          });
        }
      }
      return accepted;
    });
  }
}
