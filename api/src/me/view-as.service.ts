import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { IdentityProfileService } from '../auth/identity-profile.service.ts';
import { RegisteredClients } from '../auth/registered-clients.service.ts';
import type { ShellUser } from '../auth/shell-user.ts';
import type { PersonRow, ViewAsRow } from '../db/schema.ts';
import { TeamRepository } from '../team/team.repository.ts';
import {
  type MeResponse,
  type PersonResponse,
  VIEW_AS_MINUTES,
  type ViewingAs,
} from './me.types.ts';
import { PeopleRepository } from './people.repository.ts';

/**
 * Who is signed in, and "view as": an OEF admin sees Digital Service as
 * another person, read only, for VIEW_AS_MINUTES. Every view is kept in the
 * view_as table and logged. Apps learn about it from GET /me and must not let
 * anything be saved while it lasts (the App SDK's viewer is read only).
 */
@Injectable()
export class ViewAsService {
  private readonly logger = new Logger('ViewAs');

  constructor(
    private readonly people: PeopleRepository,
    private readonly profiles: IdentityProfileService,
    private readonly team: TeamRepository,
    private readonly registeredClients: RegisteredClients,
  ) {}

  async me(
    user: ShellUser,
    authorization: string | undefined,
  ): Promise<MeResponse> {
    const profile = await this.profiles.profile(user, authorization);
    await this.people.recordVisit(profile);
    // Invitations to this email become roles (teams and roles), when the
    // email can be trusted to be theirs (emailTrusted says when).
    if (profile.email && this.profiles.emailTrusted(profile)) {
      const accepted = await this.team.acceptInvitations({
        sub: profile.sub,
        email: profile.email,
      });
      if (accepted)
        this.logger.log('Invitations accepted', {
          email: profile.email,
          accepted,
        });
    }
    const isAdmin = this.profiles.isAdmin(profile);
    // Only an OEF admin's view counts: one who lost the right sees themselves again.
    const open = isAdmin ? await this.people.openView(profile.sub) : null;
    return {
      sub: profile.sub,
      email: profile.email,
      name: profile.name,
      isAdmin,
      devFake: Boolean(user.devFake),
      viewingAs: open ? this.toViewingAs(open.view, open.person) : null,
      app:
        user.shellClient || !user.clientId
          ? null
          : {
              clientId: user.clientId,
              ids: await this.registeredClients.appsFor(user.clientId),
            },
    };
  }

  async list(): Promise<PersonResponse[]> {
    const rows = await this.people.list();
    return rows.map((row) => ({
      sub: row.sub,
      email: row.email,
      name: row.name,
      isAdmin: this.profiles.isAdmin(row),
      lastSeenAt: row.lastSeenAt.toISOString(),
    }));
  }

  async start(
    user: ShellUser,
    authorization: string | undefined,
    targetSub: string,
  ): Promise<ViewingAs> {
    const actor = await this.profiles.profile(user, authorization);
    if (targetSub === actor.sub)
      throw new BadRequestException('You are already yourself.');
    const target = await this.people.find(targetSub);
    if (!target)
      throw new NotFoundException(
        'No one with that id has used Digital Service.',
      );

    const endsAt = new Date(Date.now() + VIEW_AS_MINUTES * 60_000);
    const view = await this.people.startView({
      actorSub: actor.sub,
      actorEmail: actor.email,
      targetSub,
      endsAt,
    });
    this.logger.log('View as started', {
      actor: actor.email,
      target: target.email,
      endsAt: endsAt.toISOString(),
    });
    return this.toViewingAs(view, target);
  }

  async stop(user: ShellUser): Promise<void> {
    const ended = await this.people.endViews(user.sub);
    if (ended > 0) this.logger.log('View as ended', { actor: user.sub });
  }

  private toViewingAs(view: ViewAsRow, person: PersonRow): ViewingAs {
    return {
      sub: person.sub,
      email: person.email,
      name: person.name,
      isAdmin: this.profiles.isAdmin(person),
      startedAt: view.startedAt.toISOString(),
      endsAt: view.endsAt.toISOString(),
    };
  }
}
