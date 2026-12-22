import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { IdentityProfileService } from '../auth/identity-profile.service.ts';
import type { ShellUser } from '../auth/shell-user.ts';
import { isUniqueViolation } from '../registry/registry.repository.ts';
import type {
  InvitationRow,
  PersonRow,
  TeamChangeRow,
} from '../db/schema.ts';
import {
  type ChangeInput,
  type CityWithNetworks,
  type MemberRow,
  type Scope,
  TeamRepository,
} from './team.repository.ts';
import {
  type Actor,
  cityPowers,
  cityStandings,
  isOrganisationRole,
  organisationPowers,
  organisationStandings,
  type PlanApp,
  type Role,
} from './team.rules.ts';
import type {
  ChangeAssignment,
  CityTeam,
  InviteToCity,
  InviteToOrganisation,
  Member,
  OrganisationTeam,
  PendingInvitation,
  PersonRef,
  Supporter,
  TeamChange,
  TeamOverview,
} from './team.types.ts';

const ROLE_NAMES: Record<Role, string> = {
  'city-manager': 'City Manager',
  'city-user': 'City User',
  'support-group-manager': 'Support Group Manager',
  'organisation-admin': 'Organisation Admin',
};

/** "a City Manager", "an Organisation Admin". */
const aRole = (role: Role) =>
  `${role === 'organisation-admin' ? 'an' : 'a'} ${ROLE_NAMES[role]}`;

/**
 * Teams and roles: who holds which role in which city or organisation, the
 * invitations waiting, who sees a city's stages, and the log of every change.
 * The caller's powers are worked out from their roles in the database on each
 * request (team.rules.ts); the page only shows what the answer allows.
 */
@Injectable()
export class TeamService {
  private readonly logger = new Logger('Team');

  constructor(
    private readonly team: TeamRepository,
    private readonly profiles: IdentityProfileService,
  ) {}

  private async actor(
    user: ShellUser,
    authorization: string | undefined,
  ): Promise<Actor & { email: string | null; name: string | null }> {
    const profile = await this.profiles.profile(user, authorization);
    const holdings = await this.team.holdings(profile.sub);
    return {
      sub: profile.sub,
      email: profile.email,
      name: profile.name,
      oefAdmin: this.profiles.isAdmin(profile),
      holdings,
    };
  }

  async overview(
    user: ShellUser,
    authorization: string | undefined,
  ): Promise<TeamOverview> {
    const actor = await this.actor(user, authorization);
    const [cities, organisations, counts, holdings] = await Promise.all([
      this.team.cities(),
      this.team.organisations(),
      this.team.counts(),
      this.team.holdings(actor.sub),
    ]);
    const scope = (city: CityWithNetworks) => ({
      id: city.id,
      networkIds: city.networks.map((network) => network.id),
    });
    return {
      you: {
        sub: actor.sub,
        name: actor.name,
        email: actor.email,
        oefAdmin: actor.oefAdmin,
        roles: holdings.flatMap((holding) => {
          const city = cities.find((each) => each.id === holding.cityRecordId);
          const organisation = organisations.find(
            (each) => each.id === holding.organisationId,
          );
          const where = city
            ? { kind: 'city' as const, id: city.id, name: city.name }
            : organisation
              ? { kind: 'organisation' as const, id: organisation.id, name: organisation.name }
              : null;
          return where
            ? [{ role: holding.role, scope: where, applications: holding.applications }]
            : [];
        }),
      },
      // A City User sees their own role (above), not their city's team.
      cities: cities
        .filter((city) => cityPowers(actor, scope(city)).seeTeam)
        .map((city) => ({
          ...city,
          members: counts.membersByCity.get(city.id) ?? 0,
          invited: counts.invitedByCity.get(city.id) ?? 0,
        })),
      organisations: organisations
        .filter((organisation) => organisationPowers(actor, organisation.id).seeTeam)
        .map((organisation) => ({
          id: organisation.id,
          name: organisation.name,
          kind: organisation.kind,
          members: counts.membersByOrganisation.get(organisation.id) ?? 0,
        })),
    };
  }

  // ---- Cities

  /** The city and what the caller may do there. 404 for a city they have no say over. */
  private async cityFor(actor: Actor, cityId: string) {
    const city = await this.team.city(cityId);
    const scope = city && {
      id: city.id,
      networkIds: city.networks.map((network) => network.id),
    };
    const powers = scope ? cityPowers(actor, scope) : null;
    // Not found and not yours read the same, so ids can't be probed.
    if (!city || !scope || !powers?.seeTeam)
      throw new NotFoundException('No city with that id is yours to manage.');
    return { city, scope, powers };
  }

  async city(
    user: ShellUser,
    authorization: string | undefined,
    cityId: string,
  ): Promise<CityTeam> {
    const actor = await this.actor(user, authorization);
    const { city, scope, powers } = await this.cityFor(actor, cityId);
    const where: Scope = { kind: 'city', id: city.id };
    const [members, pending, viewers, supporterRows, changes] =
      await Promise.all([
        this.team.members(where),
        this.team.pendingInvitations(where),
        this.team.stageViewers(city.id),
        this.team.supporters(scope.networkIds),
        this.team.changes(where),
      ]);
    const names = await this.names(
      [...members.map((m) => m.assignment.createdBy), ...pending.map((i) => i.createdBy), ...viewers.map((v) => v.viewer.addedBy)],
      changes,
    );
    const supporters: Supporter[] = supporterRows
      .filter((row) => isOrganisationRole(row.role))
      .map((row) => ({
        person: ref(row.person),
        role: row.role as Supporter['role'],
        organisation: row.organisation,
      }));
    const viewerSubs = new Set<string | null>(viewers.map((v) => v.person.sub));
    const sgms = supporters.filter((s) => s.role === 'support-group-manager');
    return {
      city,
      standings: cityStandings(actor, scope),
      can: {
        invite: powers.invite,
        changeRole: powers.changeRole,
        setApps: powers.setApps,
        remove: powers.remove,
        manageStageViewers: powers.manageStageViewers,
      },
      members: members.map((row) => this.member(row, actor.sub, names)),
      invitations: pending.map((row) => this.pending(row, names)),
      stageViewers: viewers.map((row) => ({
        person: ref(row.person),
        organisation:
          sgms.find((s) => s.person.sub === row.person.sub)?.organisation ?? null,
        addedAt: row.viewer.addedAt.toISOString(),
        addedBy: names.bySub(row.viewer.addedBy),
      })),
      stageViewerCandidates: powers.manageStageViewers
        ? sgms.filter(
            (s, index) =>
              !viewerSubs.has(s.person.sub) &&
              sgms.findIndex((other) => other.person.sub === s.person.sub) === index,
          )
        : [],
      supporters,
      changes: changes.map((row) => this.change(row, names)),
    };
  }

  async inviteToCity(
    user: ShellUser,
    authorization: string | undefined,
    cityId: string,
    body: InviteToCity,
  ): Promise<PendingInvitation> {
    const actor = await this.actor(user, authorization);
    const { city, powers } = await this.cityFor(actor, cityId);
    if (!powers.invite.includes(body.role))
      throw new ForbiddenException(
        `You can’t invite ${aRole(body.role)} to ${city.name}.`,
      );
    const scope: Scope = { kind: 'city', id: city.id };
    if (body.email === actor.email?.toLowerCase())
      throw new BadRequestException('You can’t invite yourself.');
    if (await this.team.emailHoldsRole(body.email, scope))
      throw new ConflictException(
        `${body.email} already has a role in ${city.name}. Change it in the list instead.`,
      );
    const applications = body.role === 'city-user' ? body.applications : [];
    const row = await this.write(
      () =>
        this.team.invite(
          { email: body.email, role: body.role, scope, applications, createdBy: actor.sub },
          {
            actorSub: actor.sub,
            cityRecordId: city.id,
            subjectEmail: body.email,
            action: 'invited',
            detail: { role: body.role, applications },
          },
        ),
      `${body.email} is invited to ${city.name} already. Withdraw that invitation first to change it.`,
    );
    this.logger.log('Invited', { city: city.name, role: body.role, by: actor.email });
    return this.pending(row, await this.names([actor.sub], []));
  }

  // ---- Organisations

  private async organisationFor(actor: Actor, organisationId: string) {
    const organisation = await this.team.organisation(organisationId);
    const powers = organisation ? organisationPowers(actor, organisation.id) : null;
    if (!organisation || !powers?.seeTeam)
      throw new NotFoundException('No organisation with that id is yours to manage.');
    return { organisation, powers };
  }

  async organisation(
    user: ShellUser,
    authorization: string | undefined,
    organisationId: string,
  ): Promise<OrganisationTeam> {
    const actor = await this.actor(user, authorization);
    const { organisation, powers } = await this.organisationFor(actor, organisationId);
    const where: Scope = { kind: 'organisation', id: organisation.id };
    const [members, pending, cities, changes] = await Promise.all([
      this.team.members(where),
      this.team.pendingInvitations(where),
      this.team.citiesOf(organisation.id),
      this.team.changes(where),
    ]);
    const names = await this.names(
      [...members.map((m) => m.assignment.createdBy), ...pending.map((i) => i.createdBy)],
      changes,
    );
    return {
      organisation: { id: organisation.id, name: organisation.name, kind: organisation.kind },
      standings: organisationStandings(actor, organisation.id),
      can: { invite: powers.invite, remove: powers.remove, changeRole: powers.changeRole },
      members: members.map((row) => this.member(row, actor.sub, names)),
      invitations: pending.map((row) => this.pending(row, names)),
      cities,
      changes: changes.map((row) => this.change(row, names)),
    };
  }

  async inviteToOrganisation(
    user: ShellUser,
    authorization: string | undefined,
    organisationId: string,
    body: InviteToOrganisation,
  ): Promise<PendingInvitation> {
    const actor = await this.actor(user, authorization);
    const { organisation, powers } = await this.organisationFor(actor, organisationId);
    if (!powers.invite.includes(body.role))
      throw new ForbiddenException(
        `You can’t invite ${aRole(body.role)} to ${organisation.name}.`,
      );
    if (body.email === actor.email?.toLowerCase())
      throw new BadRequestException('You can’t invite yourself.');
    const scope: Scope = { kind: 'organisation', id: organisation.id };
    if (await this.team.emailHoldsRole(body.email, scope))
      throw new ConflictException(
        `${body.email} already has a role in ${organisation.name}. Change it in the list instead.`,
      );
    const row = await this.write(
      () =>
        this.team.invite(
          { email: body.email, role: body.role, scope, applications: [], createdBy: actor.sub },
          {
            actorSub: actor.sub,
            organisationId: organisation.id,
            subjectEmail: body.email,
            action: 'invited',
            detail: { role: body.role },
          },
        ),
      `${body.email} is invited to ${organisation.name} already. Withdraw that invitation first to change it.`,
    );
    this.logger.log('Invited', { organisation: organisation.name, role: body.role, by: actor.email });
    return this.pending(row, await this.names([actor.sub], []));
  }

  // ---- Changes to a role or an invitation, in a city or an organisation

  /** The scope of a role or an invitation, checked against the caller's powers there. */
  private async powersOver(actor: Actor, row: { role: string; cityRecordId: string | null; organisationId: string | null }) {
    if (row.cityRecordId) {
      const { city, powers } = await this.cityFor(actor, row.cityRecordId);
      return {
        scopeName: city.name,
        where: { cityRecordId: city.id } as const,
        canInvite: powers.invite.includes(row.role as never),
        canChangeRole: powers.changeRole,
        canSetApps: powers.setApps,
        canRemove: powers.remove,
        roles: powers.changeRole ? (['city-manager', 'city-user'] as Role[]) : [],
      };
    }
    const { organisation, powers } = await this.organisationFor(actor, row.organisationId!);
    return {
      scopeName: organisation.name,
      where: { organisationId: organisation.id } as const,
      canInvite: powers.invite.includes(row.role as never),
      canChangeRole: powers.changeRole,
      canSetApps: false,
      canRemove: powers.remove.includes(row.role as never),
      roles: powers.changeRole ? (['support-group-manager', 'organisation-admin'] as Role[]) : [],
    };
  }

  async withdrawInvitation(
    user: ShellUser,
    authorization: string | undefined,
    id: string,
  ): Promise<void> {
    const actor = await this.actor(user, authorization);
    const invitation = await this.team.invitation(id);
    if (!invitation) throw new NotFoundException('No invitation with that id.');
    const over = await this.powersOver(actor, invitation);
    if (!over.canInvite)
      throw new ForbiddenException(`You can’t withdraw an invitation to ${aRole(invitation.role as Role)}.`);
    const withdrawn = await this.team.withdraw(id, {
      actorSub: actor.sub,
      ...over.where,
      subjectEmail: invitation.email,
      action: 'invitation-withdrawn',
      detail: { role: invitation.role },
    });
    if (!withdrawn)
      throw new ConflictException('That invitation isn’t waiting any more: it was accepted or withdrawn.');
  }

  async changeAssignment(
    user: ShellUser,
    authorization: string | undefined,
    id: string,
    body: ChangeAssignment,
  ): Promise<Member> {
    const actor = await this.actor(user, authorization);
    const assignment = await this.team.assignment(id);
    if (!assignment) throw new NotFoundException('No role with that id.');
    const over = await this.powersOver(actor, assignment);
    if (assignment.personSub === actor.sub)
      throw new ForbiddenException('You can’t change your own role. Ask someone else who manages this team.');

    const role = body.role ?? (assignment.role as Role);
    const changes: ChangeInput[] = [];
    const base = { actorSub: actor.sub, ...over.where, subjectSub: assignment.personSub };
    if (body.role && body.role !== assignment.role) {
      if (!over.canChangeRole)
        throw new ForbiddenException('You can’t change roles here. A Support Group Manager can.');
      if (!over.roles.includes(body.role))
        throw new BadRequestException(`${over.scopeName} has no ${ROLE_NAMES[body.role]} role.`);
      changes.push({ ...base, action: 'role-changed', detail: { from: assignment.role, to: body.role } });
    }
    let applications: PlanApp[] | undefined;
    if (body.applications !== undefined) {
      if (role !== 'city-user')
        throw new BadRequestException('Only a City User has apps chosen for them: a City Manager has every app.');
      if (!over.canSetApps) throw new ForbiddenException('You can’t choose apps here.');
      const before = (await this.team.members({ kind: 'city', id: assignment.cityRecordId! }))
        .find((row) => row.assignment.id === id)?.applications ?? [];
      applications = body.applications;
      const same = before.length === applications.length && before.every((app) => applications!.includes(app));
      if (!same) changes.push({ ...base, action: 'apps-changed', detail: { from: before, to: applications } });
    }
    const updated = await this.team.change(id, { role: body.role, applications }, actor.sub, changes);
    if (!updated) throw new NotFoundException('That role was removed in the meantime.');
    const scope: Scope = updated.cityRecordId
      ? { kind: 'city', id: updated.cityRecordId }
      : { kind: 'organisation', id: updated.organisationId! };
    const row = (await this.team.members(scope)).find((each) => each.assignment.id === id);
    if (!row) throw new NotFoundException('That role was removed in the meantime.');
    return this.member(row, actor.sub, await this.names([row.assignment.createdBy], []));
  }

  async removeAssignment(
    user: ShellUser,
    authorization: string | undefined,
    id: string,
  ): Promise<void> {
    const actor = await this.actor(user, authorization);
    const assignment = await this.team.assignment(id);
    if (!assignment) throw new NotFoundException('No role with that id.');
    const over = await this.powersOver(actor, assignment);
    if (assignment.personSub === actor.sub)
      throw new ForbiddenException('You can’t remove yourself. Ask someone else who manages this team.');
    if (!over.canRemove)
      throw new ForbiddenException(`You can’t remove ${aRole(assignment.role as Role)} from ${over.scopeName}.`);
    const removed = await this.team.remove(id, {
      actorSub: actor.sub,
      ...over.where,
      subjectSub: assignment.personSub,
      action: 'removed',
      detail: { role: assignment.role },
    });
    if (!removed) throw new NotFoundException('That role was removed in the meantime.');
  }

  // ---- Who sees a city's stages: the city's own choice

  async addStageViewer(
    user: ShellUser,
    authorization: string | undefined,
    cityId: string,
    sub: string,
  ): Promise<void> {
    const actor = await this.actor(user, authorization);
    const { city, scope, powers } = await this.cityFor(actor, cityId);
    if (!powers.manageStageViewers)
      throw new ForbiddenException(`Only ${city.name}’s City Managers decide who sees its stages.`);
    // Only a Support Group Manager of one of the city's networks.
    const supporter = (await this.team.supporters(scope.networkIds)).find(
      (row) => row.person.sub === sub && row.role === 'support-group-manager',
    );
    if (!supporter)
      throw new BadRequestException(`That person isn’t a Support Group Manager of ${city.name}’s networks.`);
    const added = await this.team.addStageViewer(city.id, sub, actor.sub, {
      actorSub: actor.sub,
      cityRecordId: city.id,
      subjectSub: sub,
      action: 'stage-viewer-added',
      detail: { organisation: supporter.organisation.name },
    });
    if (!added) throw new ConflictException(`${supporter.person.name ?? 'They'} can already see the stages.`);
  }

  async removeStageViewer(
    user: ShellUser,
    authorization: string | undefined,
    cityId: string,
    sub: string,
  ): Promise<void> {
    const actor = await this.actor(user, authorization);
    const { city, powers } = await this.cityFor(actor, cityId);
    if (!powers.manageStageViewers)
      throw new ForbiddenException(`Only ${city.name}’s City Managers decide who sees its stages.`);
    const removed = await this.team.removeStageViewer(city.id, sub, {
      actorSub: actor.sub,
      cityRecordId: city.id,
      subjectSub: sub,
      action: 'stage-viewer-removed',
    });
    if (!removed) throw new NotFoundException('They couldn’t see the stages.');
  }

  // ---- Shaping the answers

  /** Writes, and turns "one waiting per email and scope" into a 409. */
  private async write<T>(run: () => Promise<T>, conflict: string): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(conflict);
      throw error;
    }
  }

  /** The people named in these rows: who added whom, and who did what in the log. */
  private async names(subs: (string | null)[], changes: TeamChangeRow[]) {
    const wanted = [
      ...subs,
      ...changes.flatMap((change) => [change.actorSub, change.subjectSub]),
    ].filter((sub): sub is string => Boolean(sub));
    const emails = changes
      .map((change) => change.subjectEmail)
      .filter((email): email is string => Boolean(email));
    const rows = await this.team.peopleBy([...new Set(wanted)], emails);
    return {
      bySub: (sub: string | null): PersonRef | null => {
        const row = sub ? rows.find((each) => each.sub === sub) : undefined;
        return row ? ref(row) : null;
      },
      byEmail: (email: string | null): PersonRef | null => {
        const row = email
          ? rows.find((each) => each.email?.toLowerCase() === email.toLowerCase())
          : undefined;
        return row ? ref(row) : null;
      },
    };
  }

  private member(
    row: MemberRow,
    you: string,
    names: Awaited<ReturnType<TeamService['names']>>,
  ): Member {
    return {
      assignmentId: row.assignment.id,
      person: { ...ref(row.person), lastSeenAt: row.person.lastSeenAt.toISOString() },
      role: row.assignment.role as Role,
      applications: row.assignment.role === 'city-user' ? row.applications : [],
      since: row.assignment.createdAt.toISOString(),
      addedBy: names.bySub(row.assignment.createdBy),
      you: row.person.sub === you,
    };
  }

  private pending(
    row: InvitationRow,
    names: Awaited<ReturnType<TeamService['names']>>,
  ): PendingInvitation {
    return {
      id: row.id,
      email: row.email,
      role: row.role as Role,
      applications: row.applications as PlanApp[],
      invitedAt: row.createdAt.toISOString(),
      invitedBy: names.bySub(row.createdBy),
    };
  }

  private change(
    row: TeamChangeRow,
    names: Awaited<ReturnType<TeamService['names']>>,
  ): TeamChange {
    return {
      id: row.id,
      at: row.at.toISOString(),
      actor: names.bySub(row.actorSub),
      subject:
        names.bySub(row.subjectSub) ??
        names.byEmail(row.subjectEmail) ?? {
          sub: row.subjectSub,
          name: null,
          email: row.subjectEmail,
        },
      action: row.action,
      detail: row.detail as Record<string, unknown>,
    };
  }
}

function ref(person: PersonRow): PersonRef {
  return { sub: person.sub, name: person.name, email: person.email };
}

