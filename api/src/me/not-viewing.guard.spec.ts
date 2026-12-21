import {
  ConflictException,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { IdentityProfileService } from '../auth/identity-profile.service.ts';
import type { ShellUser } from '../auth/shell-user.ts';
import { NotViewingGuard } from './not-viewing.guard.ts';
import type { PeopleRepository } from './people.repository.ts';

const admin: ShellUser = {
  sub: 'admin',
  clientId: 'ds-shell',
  shellClient: true,
};

const contextFor = (user: ShellUser | null) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

function guardWith(open: boolean, stillAdmin: boolean) {
  const people = {
    openView: vi
      .fn()
      .mockResolvedValue(
        open ? { view: { actorEmail: 'admin@example.org' }, person: {} } : null,
      ),
    endViews: vi.fn().mockResolvedValue(1),
  };
  const profiles = { isAdmin: vi.fn().mockReturnValue(stillAdmin) };
  const guard = new NotViewingGuard(
    people as unknown as PeopleRepository,
    profiles as unknown as IdentityProfileService,
  );
  return { guard, people, profiles };
}

describe('NotViewingGuard', () => {
  it('lets changes through when no view is open', async () => {
    const { guard } = guardWith(false, true);
    await expect(guard.canActivate(contextFor(admin))).resolves.toBe(true);
  });

  it('refuses changes while an admin views as someone', async () => {
    const { guard, people } = guardWith(true, true);
    await expect(guard.canActivate(contextFor(admin))).rejects.toThrow(
      ConflictException,
    );
    expect(people.endViews).not.toHaveBeenCalled();
  });

  it('ends the view of someone who is no longer an admin, and lets them through', async () => {
    const { guard, people, profiles } = guardWith(true, false);
    await expect(guard.canActivate(contextFor(admin))).resolves.toBe(true);
    expect(profiles.isAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'admin@example.org' }),
    );
    expect(people.endViews).toHaveBeenCalledWith('admin');
  });

  it('answers 401 without a caller', async () => {
    const { guard } = guardWith(false, true);
    await expect(guard.canActivate(contextFor(null))).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
