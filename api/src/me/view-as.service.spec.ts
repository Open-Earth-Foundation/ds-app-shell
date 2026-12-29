import { describe, expect, it, vi } from 'vitest';
import type { ShellUser } from '../auth/shell-user.ts';
import { ViewAsService } from './view-as.service.ts';

function setup() {
  const profiles = {
    profile: vi.fn(async (user: ShellUser) => ({
      sub: user.sub,
      email: 'elena.vidal@example.org',
      name: 'Elena Vidal',
    })),
    emailTrusted: vi.fn().mockReturnValue(false),
    isAdmin: vi.fn().mockReturnValue(false),
  };
  const people = {
    recordVisit: vi.fn().mockResolvedValue(undefined),
    openView: vi.fn().mockResolvedValue(null),
  };
  const registeredClients = {
    appsFor: vi.fn(async (clientId: string) =>
      clientId === 'dummy-app' ? ['dummy'] : [],
    ),
  };
  const service = new ViewAsService(
    people as never,
    profiles as never,
    { acceptInvitations: vi.fn() } as never,
    registeredClients as never,
  );
  return { service, registeredClients };
}

describe('ViewAsService.me', () => {
  it('names the app calling with its own token, so services serve it only its data', async () => {
    const { service } = setup();
    const me = await service.me(
      { sub: 'elena', clientId: 'dummy-app', shellClient: false },
      'Bearer app-token',
    );
    expect(me.app).toEqual({ clientId: 'dummy-app', ids: ['dummy'] });
  });

  it('names no app for the shell, which acts for the person in every app', async () => {
    const { service, registeredClients } = setup();
    const me = await service.me(
      { sub: 'elena', clientId: 'ds-shell', shellClient: true },
      'Bearer shell-token',
    );
    expect(me.app).toBeNull();
    expect(registeredClients.appsFor).not.toHaveBeenCalled();
  });
});
