import {
  type CanActivate,
  ConflictException,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { IdentityProfileService } from '../auth/identity-profile.service.ts';
import type { ShellUser } from '../auth/shell-user.ts';
import { PeopleRepository } from './people.repository.ts';

/**
 * Viewing as someone is read only: while an OEF admin has a view open, changes
 * through the shell API are refused (409) until they stop viewing. Put it after
 * the guard that checks who may make the change.
 *
 * Like GET /me, it only counts the view of someone who is still an admin: the
 * view of a person who lost the right is ended, so they aren't blocked with no
 * way to stop it.
 */
@Injectable()
export class NotViewingGuard implements CanActivate {
  constructor(
    private readonly people: PeopleRepository,
    private readonly profiles: IdentityProfileService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: ShellUser | null }>();
    const user = request.user;
    if (!user) throw new UnauthorizedException();
    const open = await this.people.openView(user.sub);
    if (!open) return true;
    const stillAdmin = this.profiles.isAdmin({
      sub: user.sub,
      email: open.view.actorEmail,
      name: null,
    });
    if (!stillAdmin) {
      await this.people.endViews(user.sub);
      return true;
    }
    throw new ConflictException(
      'You are viewing as someone, which is read only. Stop viewing first.',
    );
  }
}
