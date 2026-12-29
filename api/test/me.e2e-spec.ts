import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.ts';
import { DEV_FAKE_SUB } from '../src/auth/shell-user.ts';
import { configureApp } from '../src/configure-app.ts';
import { createDatabase } from '../src/db/drizzle.ts';
import { people, viewAs } from '../src/db/schema.ts';

// The DEV-ONLY fixed user is an OEF admin in this config (vitest.config.e2e.ts).
const ADMIN = { Authorization: 'Bearer dev-fake-user' };
const ELENA = {
  sub: '11111111-1111-4111-8111-111111111111',
  email: 'elena.vidal@example.org',
  name: 'Elena Vidal',
};

describe('Me, people and view as (e2e)', () => {
  const db = createDatabase(process.env.DATABASE_URL!);
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configureApp(
      moduleRef.createNestApplication(),
    ) as INestApplication<App>;
    await app.init();
  });

  beforeEach(async () => {
    await db.delete(viewAs);
    await db.delete(people);
    await db.insert(people).values(ELENA);
  });

  afterAll(async () => {
    await app.close();
    await db.$client.end();
  });

  const api = () => request(app.getHttpServer());

  it('GET /me answers the caller, not viewing as anyone, and records the visit', async () => {
    const response = await api().get('/me').set(ADMIN).expect(200);
    expect(response.body.data).toMatchObject({
      sub: DEV_FAKE_SUB,
      isAdmin: true,
      viewingAs: null,
      // The shell acts for the person in every app.
      app: null,
    });
    const list = await api().get('/people').set(ADMIN).expect(200);
    expect(list.body.data.map((p: { email: string }) => p.email)).toEqual([
      'dev.user@example.org',
      ELENA.email,
    ]);
    expect(list.body.data[1]).toMatchObject({
      name: 'Elena Vidal',
      isAdmin: false,
    });
  });

  it('an OEF admin views as someone, read only, then stops; the view stays on record', async () => {
    const started = await api()
      .post('/me/view-as')
      .set(ADMIN)
      .send({ sub: ELENA.sub })
      .expect(201);
    expect(started.body.data).toMatchObject({
      sub: ELENA.sub,
      email: ELENA.email,
      isAdmin: false,
    });
    const minutes =
      (Date.parse(started.body.data.endsAt) -
        Date.parse(started.body.data.startedAt)) /
      60_000;
    expect(Math.round(minutes)).toBe(30);

    const me = await api().get('/me').set(ADMIN).expect(200);
    expect(me.body.data.sub).toBe(DEV_FAKE_SUB);
    expect(me.body.data.viewingAs).toMatchObject({
      name: 'Elena Vidal',
      email: ELENA.email,
    });

    await api().delete('/me/view-as').set(ADMIN).expect(204);
    const after = await api().get('/me').set(ADMIN).expect(200);
    expect(after.body.data.viewingAs).toBeNull();

    const rows = await db.select().from(viewAs);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actorSub: DEV_FAKE_SUB,
      targetSub: ELENA.sub,
    });
    expect(rows[0].endedAt).toBeInstanceOf(Date);
  });

  it('refuses App Registry changes while viewing, and allows them again after', async () => {
    await api()
      .post('/me/view-as')
      .set(ADMIN)
      .send({ sub: ELENA.sub })
      .expect(201);
    const refused = await api()
      .patch('/apps/ghgi')
      .set(ADMIN)
      .send({ status: 'in-design' })
      .expect(409);
    expect(refused.body.message).toMatch(/Stop viewing first/);
    await api().delete('/apps/ghgi').set(ADMIN).expect(409);
    await api()
      .post('/apps')
      .set(ADMIN)
      .send({ manifestUrl: 'http://localhost:3103' })
      .expect(409);

    await api().delete('/me/view-as').set(ADMIN).expect(204);
    await api()
      .patch('/apps/ghgi')
      .set(ADMIN)
      .send({ stage: 'Plan' })
      .expect(200);
  });

  it('starting a new view ends the one before', async () => {
    await api().get('/me').set(ADMIN).expect(200);
    await api()
      .post('/me/view-as')
      .set(ADMIN)
      .send({ sub: ELENA.sub })
      .expect(201);
    await api()
      .post('/me/view-as')
      .set(ADMIN)
      .send({ sub: ELENA.sub })
      .expect(201);
    const rows = await db.select().from(viewAs);
    expect(rows.filter((row) => row.endedAt === null)).toHaveLength(1);
  });

  it('refuses yourself, someone unknown, a bad body and no token', async () => {
    await api().get('/me').set(ADMIN).expect(200);
    await api()
      .post('/me/view-as')
      .set(ADMIN)
      .send({ sub: DEV_FAKE_SUB })
      .expect(400);
    await api()
      .post('/me/view-as')
      .set(ADMIN)
      .send({ sub: '22222222-2222-4222-8222-222222222222' })
      .expect(404);
    await api()
      .post('/me/view-as')
      .set(ADMIN)
      .send({ sub: ELENA.sub, extra: true })
      .expect(400);
    await api().post('/me/view-as').send({ sub: ELENA.sub }).expect(401);
    await api().get('/people').expect(401);
    await api().delete('/me/view-as').expect(401);
  });
});
