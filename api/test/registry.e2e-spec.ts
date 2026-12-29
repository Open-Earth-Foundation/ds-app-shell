import { HttpException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.ts';
import { configureApp } from '../src/configure-app.ts';
import { createDatabase } from '../src/db/drizzle.ts';
import { apps, publishRequests } from '../src/db/schema.ts';
import { seedApps } from '../src/db/seed-apps.ts';
import { IdentityDeveloperClient } from '../src/developer/identity-developer.client.ts';
import { MANIFEST_FETCH } from '../src/registry/registry.service.ts';
import { manifestToRow } from '../src/registry/registry.types.ts';

const ADMIN = { Authorization: 'Bearer dev-fake-user' };
const MANIFEST_URL = 'http://localhost:3103/.well-known/ds-app.json';

const manifest = (changes: Record<string, unknown> = {}) => ({
  manifestVersion: '0',
  id: 'example',
  name: 'Example app',
  tagline: 'An app added to Digital Service by its address',
  stage: 'Across the journey',
  workstream: 'App Shell',
  ownerSquad: 'App Shell',
  status: 'live',
  version: '0.1.0',
  entryUrl: 'http://localhost:3103/',
  frontchannelLogoutUrl: 'http://localhost:3103/auth/frontchannel-logout',
  launch: { mode: 'link' },
  auth: { oidcClientId: 'dummy-app' },
  ...changes,
});

describe('App Registry (e2e)', () => {
  const db = createDatabase(process.env.DATABASE_URL!);
  let app: INestApplication<App>;
  let served: unknown = manifest();
  const fakeFetch = vi.fn(
    async () => new Response(JSON.stringify(served), { status: 200 }),
  );
  // OpenEarth Identity, where installing an app opens its sign-in.
  const identity = { publish: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MANIFEST_FETCH)
      .useValue(fakeFetch)
      .overrideProvider(IdentityDeveloperClient)
      .useValue(identity)
      .compile();
    app = configureApp(
      moduleRef.createNestApplication(),
    ) as INestApplication<App>;
    await app.init();
  });

  beforeEach(async () => {
    served = manifest();
    fakeFetch.mockClear();
    identity.publish.mockReset().mockResolvedValue({});
    await db.delete(apps);
    const rows = seedApps({ dummy: 'http://localhost:3101' }).map(
      (seed, index) => ({
        ...manifestToRow(seed.manifest as never, seed.manifestUrl, 'seed'),
        sortOrder: index + 1,
        installedBy: 'seed',
      }),
    );
    await db.insert(apps).values(rows);
  });

  afterAll(async () => {
    await app.close();
    await db.$client.end();
  });

  it('GET /apps lists the ten seeded apps in launcher order, without signing in', async () => {
    const response = await request(app.getHttpServer())
      .get('/apps')
      .expect(200);
    expect(response.body.data.map((a: { id: string }) => a.id)).toEqual([
      'ghgi',
      'crva',
      'cap',
      'hiap',
      'actions',
      'finance',
      'monitor',
      'report',
      'knowledge',
      'dummy',
    ]);
    expect(response.body.data[0]).toMatchObject({
      name: 'Inventory',
      status: 'in-design',
      stage: 'Plan',
      entryUrl: null,
      records: null,
    });
    expect(response.body.data.at(-1)).toMatchObject({
      name: 'Dummy app',
      status: 'live',
      stage: 'Other',
      records: {
        snapshotsUrl: 'http://localhost:3101/api/records/snapshots',
        contract: 'dummy-to-warehouse',
      },
    });
  });

  it('GET /apps/:id answers one app, or 404', async () => {
    await request(app.getHttpServer()).get('/apps/crva').expect(200);
    await request(app.getHttpServer()).get('/apps/nope').expect(404);
  });

  it('GET /me needs a signed-in user', async () => {
    await request(app.getHttpServer()).get('/me').expect(401);
    const me = await request(app.getHttpServer())
      .get('/me')
      .set(ADMIN)
      .expect(200);
    expect(me.body.data).toMatchObject({
      email: 'dev.user@example.org',
      isAdmin: true,
      devFake: true,
    });
  });

  it('POST /apps installs an app from its manifest address, last in the list', async () => {
    const created = await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL })
      .expect(201);
    expect(created.body.data).toMatchObject({
      id: 'example',
      source: 'manifest',
      manifestUrl: MANIFEST_URL,
      sortOrder: 11,
    });
    expect(fakeFetch).toHaveBeenCalledOnce();
    // Installing is the admin's review: everyone may sign in to the app.
    expect(identity.publish).toHaveBeenCalledWith(
      ADMIN.Authorization,
      'dummy-app',
    );

    const list = await request(app.getHttpServer()).get('/apps').expect(200);
    expect(list.body.data.at(-1)).toMatchObject({
      id: 'example',
      status: 'live',
    });
  });

  it('POST /apps takes the app off again when its sign-in can’t be opened', async () => {
    identity.publish.mockRejectedValue(
      new HttpException({ message: 'No client with that id' }, 404),
    );
    const refused = await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL })
      .expect(422);
    expect(refused.body.message).toMatch(/can't open the sign-in "dummy-app"/);
    await request(app.getHttpServer()).get('/apps/example').expect(404);
  });

  it('POST /apps puts the app under the step the admin chooses', async () => {
    const chosen = await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL, stage: 'Other' })
      .expect(201);
    expect(chosen.body.data.stage).toBe('Other');
    await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL, stage: 'Build' })
      .expect(400);
  });

  it('POST /apps refuses without a token, twice the same app, and a bad manifest', async () => {
    await request(app.getHttpServer())
      .post('/apps')
      .send({ manifestUrl: MANIFEST_URL })
      .expect(401);
    await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL })
      .expect(201);
    await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL })
      .expect(409);

    served = manifest({ id: 'other', stage: 'Build' });
    const invalid = await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL })
      .expect(422);
    expect(invalid.body.errors.join(' ')).toMatch(/stage/);
  });

  it('POST /apps refuses an address outside the allowed origins and unknown fields', async () => {
    const outside = await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: 'http://evil.test/.well-known/ds-app.json' })
      .expect(400);
    expect(outside.body.message).toMatch(/can't be installed from/);
    expect(fakeFetch).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: MANIFEST_URL, status: 'live' })
      .expect(400);
  });

  it('PATCH /apps/:id changes the step, and refuses an empty change', async () => {
    const moved = await request(app.getHttpServer())
      .patch('/apps/knowledge')
      .set(ADMIN)
      .send({ stage: 'Other' })
      .expect(200);
    expect(moved.body.data).toMatchObject({
      stage: 'Other',
      status: 'in-design',
    });
    await request(app.getHttpServer())
      .patch('/apps/knowledge')
      .set(ADMIN)
      .send({})
      .expect(400);
  });

  it('PATCH /apps/:id changes the status, but not to live without an address', async () => {
    const patched = await request(app.getHttpServer())
      .patch('/apps/ghgi')
      .set(ADMIN)
      .send({ status: 'in-design' })
      .expect(200);
    expect(patched.body.data.status).toBe('in-design');
    await request(app.getHttpServer())
      .patch('/apps/cap')
      .set(ADMIN)
      .send({ status: 'live' })
      .expect(422);
    await request(app.getHttpServer())
      .patch('/apps/cap')
      .set(ADMIN)
      .send({ status: 'beta' })
      .expect(400);
    await request(app.getHttpServer())
      .patch('/apps/cap')
      .send({ status: 'in-design' })
      .expect(401);
  });

  it('DELETE /apps/:id removes an app', async () => {
    await request(app.getHttpServer())
      .delete('/apps/knowledge')
      .set(ADMIN)
      .expect(204);
    await request(app.getHttpServer()).get('/apps/knowledge').expect(404);
    await request(app.getHttpServer())
      .delete('/apps/knowledge')
      .set(ADMIN)
      .expect(404);
  });

  it('DELETE /apps/:id refuses an app a developer put on the home', async () => {
    const [dummy] = await db.select().from(apps).where(eq(apps.id, 'dummy'));
    const [published] = await db
      .insert(publishRequests)
      .values({
        clientId: dummy.oidcClientId.toUpperCase(),
        appId: 'dummy',
        appName: 'Dummy app',
        developerSub: 'developer',
        appUrl: 'http://localhost:3101',
        manifestUrl: 'http://localhost:3101/.well-known/ds-app.json',
        manifest: {},
        stage: 'Plan',
        status: 'published',
      })
      .returning();
    try {
      const { body } = await request(app.getHttpServer())
        .delete('/apps/dummy')
        .set(ADMIN)
        .expect(409);
      expect(body.message).toMatch(/Take it down/);
      await request(app.getHttpServer()).get('/apps/dummy').expect(200);
    } finally {
      await db
        .delete(publishRequests)
        .where(eq(publishRequests.id, published.id));
    }
  });
});
