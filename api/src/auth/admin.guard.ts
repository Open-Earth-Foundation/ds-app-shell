import { type CanActivate, type ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { IdentityProfileService } from './identity-profile.service.js';
import type { ShellUser } from './shell-user.js';

/**
 * Lets OEF admins through. Runs after the global authentication guard, which
 * puts the caller on `request.user` (AuthenticationContext only opens later,
 * around the handler). Answers 403 for anyone else.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly profiles: IdentityProfileService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: ShellUser | null }>();
    if (!request.user) throw new UnauthorizedException();
    const profile = await this.profiles.profile(request.user, request.headers.authorization);
    if (!this.profiles.isAdmin(profile)) {
      throw new ForbiddenException('Only OEF admins can change the apps.');
    }
    return true;
  }
}
