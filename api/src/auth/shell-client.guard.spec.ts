import {
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ShellClientGuard } from './shell-client.guard.js';
import type { ShellUser } from './shell-user.js';

const contextFor = (user: ShellUser | null) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('ShellClientGuard', () => {
  const guard = new ShellClientGuard();

  it('lets the shell through', () => {
    expect(
      guard.canActivate(
        contextFor({ sub: 'sub', clientId: 'ds-shell', shellClient: true }),
      ),
    ).toBe(true);
  });

  it('refuses a registered app’s token with a 403', () => {
    expect(() =>
      guard.canActivate(
        contextFor({ sub: 'sub', clientId: 'dummy-app', shellClient: false }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('answers 401 without a caller', () => {
    expect(() => guard.canActivate(contextFor(null))).toThrow(
      UnauthorizedException,
    );
  });
});
