import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { ShellUser } from './shell-user.ts';

/**
 * The caller, when they call from the shell. 401 without one; 403 for a
 * registered app's token, which may read but never change anything.
 *
 * Guards run after the global authentication guard, which puts the caller on
 * `request.user` (AuthenticationContext only opens later, around the handler).
 */
export function shellCaller(context: ExecutionContext): ShellUser {
  const request = context
    .switchToHttp()
    .getRequest<Request & { user?: ShellUser | null }>();
  if (!request.user) throw new UnauthorizedException();
  if (!request.user.shellClient)
    throw new ForbiddenException('Only the shell can do this, not an app.');
  return request.user;
}

/** Lets callers through only from the shell, not from an app. */
@Injectable()
export class ShellClientGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    shellCaller(context);
    return true;
  }
}
