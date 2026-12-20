import {
  type CanActivate,
  ConflictException,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { ShellUser } from '../auth/shell-user.js';
import { PeopleRepository } from './people.repository.js';

/**
 * Viewing as someone is read only: while an OEF admin has a view open, changes
 * through the shell API are refused (409) until they stop viewing. Put it after
 * the guard that checks who may make the change.
 */
@Injectable()
export class NotViewingGuard implements CanActivate {
  constructor(private readonly people: PeopleRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: ShellUser | null }>();
    if (!request.user) throw new UnauthorizedException();
    if (await this.people.openView(request.user.sub)) {
      throw new ConflictException(
        'You are viewing as someone, which is read only. Stop viewing first.',
      );
    }
    return true;
  }
}
