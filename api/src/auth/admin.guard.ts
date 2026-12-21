import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { IdentityProfileService } from './identity-profile.service.js';
import { shellCaller } from './shell-client.guard.js';

/**
 * Lets OEF admins through, calling from the shell (not from an app). Answers
 * 403 for anyone else.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly profiles: IdentityProfileService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const user = shellCaller(context);
    const profile = await this.profiles.profile(
      user,
      context.switchToHttp().getRequest<Request>().headers.authorization,
    );
    if (!this.profiles.isAdmin(profile)) {
      throw new ForbiddenException(
        'Only the Digital Service Tech Team can do this.',
      );
    }
    return true;
  }
}
