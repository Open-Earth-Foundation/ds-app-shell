import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishRequestRow } from '../db/schema.js';
import type { DsAppManifest } from '../registry/manifest.js';
import { DeveloperService, manifestAddress } from './developer.service.js';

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
    review: 'review',
    reason: null,
    decidedBy: null,
    decidedAt: null,
    createdAt: new Date('2026-12-21T00:00:00Z'),
    ...values,
  };
}

function setup(options: { approved?: boolean } = {}) {
  const identity = {
    me: vi.fn().mockResolvedValue({
      sub: 'dev-sub',
      email: 'dev@example.org',
      name: 'Dev',
      approved: options.approved ?? false,
      approvedAt: null,
      isAdmin: false,
    }),
    getClient: vi.fn().mockResolvedValue({ clientId: 'client-1' }),
    publish: vi.fn().mockResolvedValue({}),
    unpublish: vi.fn().mockResolvedValue({}),
    approveDeveloper: vi.fn().mockResolvedValue({}),
  };
  const requests = {
    latest: vi.fn().mockResolvedValue(null),
    insert: vi.fn(async (values: Partial<PublishRequestRow>) =>
      rowFrom(values),
    ),
    find: vi.fn(),
    decide: vi.fn(async (_id: string, change: Partial<PublishRequestRow>) =>
      rowFrom(change),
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

  it('asks the Tech Team when the developer is not approved yet', async () => {
    ctx = setup();
    const result = await ctx.service.publish(user, AUTH, 'client-1', asking);
    expect(result.published).toBe(false);
    expect(result.request.status).toBe('waiting');
    expect(ctx.identity.publish).not.toHaveBeenCalled();
    expect(ctx.registry.installManifest).not.toHaveBeenCalled();
  });

  it('needs who is behind the app and what it does, the first time', async () => {
    ctx = setup();
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', {
        appUrl: asking.appUrl,
        stage: 'Implement',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('puts an approved developer’s app on the home at once', async () => {
    ctx = setup({ approved: true });
    const result = await ctx.service.publish(user, AUTH, 'client-1', {
      appUrl: asking.appUrl,
      stage: 'Monitor',
    });
    expect(result.published).toBe(true);
    expect(result.request).toMatchObject({
      status: 'published',
      review: 'direct',
    });
    expect(ctx.identity.publish).toHaveBeenCalledWith(AUTH, 'client-1');
    expect(ctx.registry.installManifest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tree-tracker' }),
      'http://localhost:3103/.well-known/ds-app.json',
      'dev-sub',
      'Monitor',
    );
  });

  it('refuses a manifest that names another app’s sign-in', async () => {
    ctx = setup({ approved: true });
    ctx.registry.readManifest.mockResolvedValue(manifest('ds-shell'));
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(ctx.identity.publish).not.toHaveBeenCalled();
  });

  it('refuses a second request while one is waiting', async () => {
    ctx = setup();
    ctx.requests.latest.mockResolvedValue(rowFrom({ status: 'waiting' }));
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('sends an app the Tech Team took down back to them, even when approved', async () => {
    ctx = setup({ approved: true });
    ctx.requests.latest.mockResolvedValue(rowFrom({ status: 'taken-down' }));
    const result = await ctx.service.publish(user, AUTH, 'client-1', asking);
    expect(result.published).toBe(false);
    expect(ctx.identity.publish).not.toHaveBeenCalled();
  });

  it('refuses an app id that is already on the home', async () => {
    ctx = setup({ approved: true });
    ctx.registryRows.find.mockResolvedValue({ id: 'tree-tracker' });
    await expect(
      ctx.service.publish(user, AUTH, 'client-1', asking),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('DeveloperService review', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it('approving approves the developer, opens sign-in and installs the app', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'waiting' }));
    const result = await ctx.service.approve(
      reviewer,
      'Bearer admin',
      'id',
      'Plan',
    );
    expect(ctx.identity.approveDeveloper).toHaveBeenCalledWith(
      'Bearer admin',
      'dev-sub',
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

  it('taking down removes the app from the home and puts it back in testing', async () => {
    ctx.requests.find.mockResolvedValue(rowFrom({ status: 'published' }));
    ctx.registryRows.find.mockResolvedValue({ id: 'tree-tracker' });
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
    );
    expect(result).toMatchObject({
      status: 'taken-down',
      reason: 'Shows the wrong data',
    });
  });
});
