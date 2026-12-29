import {
  ConflictException,
  HttpException,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishRequestRow } from '../db/schema.ts';
import type { DsAppManifest } from '../registry/manifest.ts';
import { DeveloperService, manifestAddress } from './developer.service.ts';

const AUTH = 'Bearer developer-token';
const user = { sub: 'dev-sub', clientId: 'ds-shell', shellClient: true };
const reviewer = { sub: 'admin-sub', clientId: 'ds-shell', shellClient: true };

const manifest = (clientId = 'client-1'): DsAppManifest => ({
  manifestVersion: '0',
  id: 'tree-tracker',
  name: 'Tree planting tracker',
  tagline: 'Count street trees',
  stage: 'Implement',
  workstream: 'Partners',
  ownerSquad: 'Example Partner',
  status: 'live',
  version: '0.1.0',
  entryUrl: 'http://localhost:3103',
  launch: { mode: 'link' },
  auth: { oidcClientId: clientId },
});

function rowFrom(values: Partial<PublishRequestRow>): PublishRequestRow {
  return {
    id: '00000000-0000-4000-8000-0000000000aa',
    clientId: 'client-1',
    appId: 'tree-tracker',
    appName: 'Tree planting tracker',
    developerSub: 'dev-sub',
    developerEmail: 'dev@example.org',
    developerName: 'Dev',
    organization: null,
    purpose: null,
    appUrl: 'http://localhost:3103',
    manifestUrl: 'http://localhost:3103/.well-known/ds-app.json',
    manifest: manifest() as unknown as Record<string, unknown>,
    stage: 'Implement',
    status: 'waiting',
    reason: null,
    decidedBy: null,
    decidedAt: null,
    createdAt: new Date('2026-12-21T00:00:00Z'),
    ...values,
  };
}

function setup(options: { identityAdmin?: boolean } = {}) {
  const identity = {
    me: vi.fn().mockResolvedValue({
      sub: 'dev-sub',
      email: 'dev@example.org',
      name: 'Dev',
      isAdmin: options.identityAdmin ?? false,
    }),
    getClient: vi.fn().mockResolvedValue({
      clientId: 'client-1',
      testing: true,
      publishRequestedAt: null,
    }),
    publish: vi.fn().mockResolvedValue({}),
    unpublish: vi.fn().mockResolvedValue({}),
    requestPublish: vi.fn().mockResolvedValue({}),
    withdrawRequest: vi.fn().mockResolvedValue({}),
    declineRequest: vi.fn().mockResolvedValue({}),
  };
  const requests = {
    latest: vi.fn().mockResolvedValue(null),
    insert: vi.fn(async (values: Partial<PublishRequestRow>) =>
      rowFrom(values),
    ),
    find: vi.fn(),
    decide: vi.fn(
      async (
        _id: string,
        _from: string,
        change: Partial<PublishRequestRow>,
      ): Promise<PublishRequestRow | null> => rowFrom(change),
    ),
  };
  const registry = {
    readManifest: vi.fn().mockResolvedValue(manifest()),
    installManifest: vi.fn().mockResolvedValue({}),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const registryRows = {
    list: vi.fn().mockResolvedValue([]),
    find: vi.fn().mockResolvedValue(null),
  };
  const profiles = {
    profile: vi.fn().mockResolvedValue({ email: 'admin@example.org' }),
  };
  const service = new DeveloperService(
    identity as never,
    requests as never,
    registry as never,
    registryRows as never,
    profiles as never,
  );
  return { service, identity, requests, registry, registryRows };
}

const identityDown = () =>
  new ServiceUnavailableException('OpenEarth Identity did not answer.');

const asking = {
  appUrl: 'http://localhost:3103',
  stage: 'Implement' as const,
  organization: 'Example Partner',
  purpose: 'Cities count the trees they plant.',
};

describe('manifestAddress', () => {
  it('adds the well-known path to a bare address, and keeps a full one', () => {
    expect(manifestAddress('http://localhost:3103')).toBe(
      'http://localhost:3103/.well-known/ds-app.json',
    );
    expect(manifestAddress('http://localhost:3103/x/ds-app.json')).toBe(
      'http://localhost:3103/x/ds-app.json',
    );
  });
});

describe('DeveloperService.publish', () => {
  let ctx: ReturnType<typeof setup>;

  it('asks the Tech Team, here and in OpenEarth Identity', async () => {
    ctx = setup();
    const request = await ctx.service.publish(user, AUTH, 'client-1', asking);
    expect(request).toMatchObject({
      status: 'waiting',
      organization: 'Example Partner',
      purpose: 'Cities count the trees they plant.',
    });
    expect(ctx.identity.requestPublish).toHaveBeenCalledWith(AUTH, 'client-1');
    expect(ctx.identity.publish).not.toHaveBeenCalled();
    expect(ctx.registry.installManifest).not.toHaveBeenCalled();
  });

  it('waits for review every time, whatever is on the home already', async () => {
    ctx = setup();
    ctx.requests.latest.mockResolvedValue(rowFrom({ status: 'declined' }));
    ctx.registryRows.list.mockResolvedValue([
      { id: 'other-app', oidcClientId: 'client-2' },
    ]);
    const request = await ctx.service.publish(user, AUTH, 'client-1', asking);
    expect(request.status).toBe('waiting');
    expect(ctx.identity.publish).not.toHaveBeenCalled();
  });

  it('asks only here for an identity admin, who reviews rather than asks', async () => {
    ctx = setup({ identityAdmin: true });
    const request = await ctx.service.publish(user, AUTH, 'client-1', asking);
    expect(request.status).toBe('waiting');
    expect(ctx.identity.requestPublish).not.toHaveBeenCalled();
  });

  it('asks only here when everyone can already sign in', async () => {
    ctx = setup();
    ctx.identity.getClient.mockResolvedValue({
      clientId: 'client-1',
      testing: false,
      publishRequestedAt: null,
    });
    await ctx.service.publish(user, AUTH, 'client-1', asking);
    expect(ctx.identity.requestPublish).not.toHaveBeenCalled();
  });

  it('refuses a second request sent at the same moment, and takes back the one in OpenEarth Identity', async () => {
    ctx = setup();
    ctx.requests.insert.mockRejectedValue(
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(ctx.identity.withdrawRequest).toHaveBeenCalledWith(AUTH, 'client-1');
  });

  it('keeps a request the developer had already made in OpenEarth Identity', async () => {
    ctx = setup();
    ctx.identity.getClient.mockResolvedValue({
      clientId: 'client-1',
      testing: true,
      publishRequestedAt: '2026-12-20T00:00:00.000Z',
    });
    ctx.requests.insert.mockRejectedValue(new Error('database down'));
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toThrow('database down');
    expect(ctx.identity.withdrawRequest).not.toHaveBeenCalled();
  });

  it('writes nothing when OpenEarth Identity doesn’t answer', async () => {
    ctx = setup();
    ctx.identity.requestPublish.mockRejectedValue(identityDown());
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(ctx.requests.insert).not.toHaveBeenCalled();
  });

  it('refuses a manifest that names another app’s sign-in', async () => {
    ctx = setup();
    ctx.registry.readManifest.mockResolvedValue(manifest('ds-shell'));
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(ctx.identity.requestPublish).not.toHaveBeenCalled();
  });

  it('refuses a second request while one is waiting', async () => {
    ctx = setup();
    ctx.requests.latest.mockResolvedValue(rowFrom({ status: 'waiting' }));
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses an app id that is already on the home', async () => {
    ctx = setup();
    ctx.registryRows.find.mockResolvedValue({ id: 'tree-tracker' });
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs an undo that fails, and answers with the first error', async () => {
    ctx = setup();
    const logged = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    ctx.requests.insert.mockRejectedValue(new Error('database down'));
    ctx.identity.withdrawRequest.mockRejectedValue(identityDown());
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toThrow('database down');
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining('could not take the request back'),
      expect.objectContaining({ clientId: 'client-1' }),
    );
    logged.mockRestore();
  });
});

describe('DeveloperService review', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it('approving opens this app’s sign-in and installs it, and vouches for nothing else', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    const result = await ctx.service.approve(
      reviewer,
      'Bearer admin',
      'id',
      'Plan',
    );
    expect(ctx.identity.publish).toHaveBeenCalledWith(
      'Bearer admin',
      'client-1',
    );
    expect(ctx.registry.installManifest).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      'dev-sub',
      'Plan',
    );
    expect(result).toMatchObject({
      status: 'published',
      decidedBy: 'admin@example.org',
    });
  });

  it('won’t approve a request decided already', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'declined' }));
    await expect(
      ctx.service.approve(reviewer, 'Bearer admin', 'id'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('records the app that went on the home, as its manifest is now', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.registry.readManifest.mockResolvedValue({
      ...manifest(),
      id: 'street-trees',
      name: 'Street trees',
    });
    await ctx.service.approve(reviewer, 'Bearer admin', 'id');
    expect(ctx.requests.decide).toHaveBeenCalledWith(
      'id',
      'waiting',
      expect.objectContaining({
        appId: 'street-trees',
        appName: 'Street trees',
      }),
    );
  });

  it('changes nothing in OpenEarth Identity when the app can’t go on the home', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.registry.installManifest.mockRejectedValue(
      new ConflictException(
        'An app with id "tree-tracker" is already installed.',
      ),
    );
    await expect(
      ctx.service.approve(reviewer, 'Bearer admin', 'id'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(ctx.identity.publish).not.toHaveBeenCalled();
  });

  it('takes the app off the home again when opening its sign-in fails', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.identity.publish.mockRejectedValue(identityDown());
    await expect(
      ctx.service.approve(reviewer, 'Bearer admin', 'id'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(ctx.registry.remove).toHaveBeenCalledWith('tree-tracker');
    expect(ctx.requests.decide).not.toHaveBeenCalled();
  });

  it('undoes the home and the sign-in when the decision can’t be written', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    const order: string[] = [];
    ctx.requests.decide.mockRejectedValue(new Error('database down'));
    ctx.identity.unpublish.mockImplementation(async () =>
      order.push('unpublish'),
    );
    ctx.registry.remove.mockImplementation(async () => {
      order.push('remove');
    });
    await expect(
      ctx.service.approve(reviewer, 'Bearer admin', 'id'),
    ).rejects.toThrow('database down');
    expect(ctx.identity.unpublish).toHaveBeenCalledWith(
      'Bearer admin',
      'client-1',
    );
    expect(order).toEqual(['unpublish', 'remove']);
  });

  it('leaves a sign-in that was open before as it was', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.identity.getClient.mockResolvedValue({
      clientId: 'client-1',
      testing: false,
      publishRequestedAt: null,
    });
    ctx.requests.decide.mockRejectedValue(new Error('database down'));
    await expect(
      ctx.service.approve(reviewer, 'Bearer admin', 'id'),
    ).rejects.toThrow('database down');
    expect(ctx.identity.unpublish).not.toHaveBeenCalled();
    expect(ctx.registry.remove).toHaveBeenCalledWith('tree-tracker');
  });

  it('undoes an approval that another reviewer’s decision beat', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.requests.decide.mockResolvedValue(null);
    await expect(
      ctx.service.approve(reviewer, 'Bearer admin', 'id'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(ctx.identity.unpublish).toHaveBeenCalled();
    expect(ctx.registry.remove).toHaveBeenCalledWith('tree-tracker');
  });

  it('declines in OpenEarth Identity too, with the same reason', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    const result = await ctx.service.decline(
      reviewer,
      'Bearer admin',
      'id',
      'Not for cities',
    );
    expect(ctx.identity.declineRequest).toHaveBeenCalledWith(
      'Bearer admin',
      'client-1',
      'Not for cities',
    );
    expect(result).toMatchObject({
      status: 'declined',
      reason: 'Not for cities',
    });
  });

  it('declines here when nothing waits in OpenEarth Identity', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.identity.declineRequest.mockRejectedValue(
      new HttpException({ message: 'Nobody is asking' }, 409),
    );
    const result = await ctx.service.decline(
      reviewer,
      'Bearer admin',
      'id',
      'Not for cities',
    );
    expect(result.status).toBe('declined');
  });

  it('changes nothing when OpenEarth Identity doesn’t answer the decline', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.identity.declineRequest.mockRejectedValue(identityDown());
    await expect(
      ctx.service.decline(reviewer, 'Bearer admin', 'id', 'Not for cities'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(ctx.requests.decide).not.toHaveBeenCalled();
  });

  it('won’t decline a request someone decided in the meantime', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    ctx.requests.decide.mockResolvedValue(null);
    await expect(
      ctx.service.decline(reviewer, 'Bearer admin', 'id', 'Not for cities'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(ctx.requests.decide).toHaveBeenCalledWith(
      'id',
      'waiting',
      expect.objectContaining({ status: 'declined' }),
    );
  });

  it('taking down removes the app from the home and puts it back in testing', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'published' }));
    ctx.registryRows.find.mockResolvedValue({
      id: 'tree-tracker',
      oidcClientId: 'client-1',
    });
    const result = await ctx.service.takeDown(
      reviewer,
      'Bearer admin',
      'id',
      'Shows the wrong data',
    );
    expect(ctx.registry.remove).toHaveBeenCalledWith('tree-tracker');
    expect(ctx.identity.unpublish).toHaveBeenCalledWith(
      'Bearer admin',
      'client-1',
      'Shows the wrong data',
    );
    expect(result).toMatchObject({
      status: 'taken-down',
      reason: 'Shows the wrong data',
    });
  });

  it('taking down leaves another app that has the same id on the home', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'published' }));
    ctx.registryRows.find.mockResolvedValue({
      id: 'tree-tracker',
      oidcClientId: 'someone-else',
    });
    await ctx.service.takeDown(reviewer, 'Bearer admin', 'id');
    expect(ctx.registry.remove).not.toHaveBeenCalled();
    expect(ctx.identity.unpublish).toHaveBeenCalledWith(
      'Bearer admin',
      'client-1',
      undefined,
    );
  });
});
