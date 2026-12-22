import {
  type ExecutionContext,
  type INestApplication,
  Injectable,
} from '@nestjs/common';
import {
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.ts';
import { IdentityProfileService } from '../src/auth/identity-profile.service.ts';
import { DEV_FAKE_SUB, type ShellUser } from '../src/auth/shell-user.ts';
import { configureApp } from '../src/configure-app.ts';
import { createDatabase } from '../src/db/drizzle.ts';
import {
  appAccess,
  cityRecords,
  invitations,
  networkMemberships,
  organisations,
  people,
  roleAssignments,
  stageViewers,
  teamChanges,
  viewAs,
} from '../src/db/schema.ts';

// Several people, each signed in to the shell: `Bearer shell:<sub>`. A
// registered app's token is `Bearer app:<sub>`. The DEV-ONLY fixed user
// (`Bearer dev-fake-user`) is the OEF admin, as in the other e2e tests.
@Injectable()
class TestUsers extends AuthenticationProvider<ShellUser> {
  constructor(registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this, { order: -1 });
  }

  authenticate(context: ExecutionContext) {
    const match = /^Bearer (shell|app):(.+)$/.exec(
      this.header(context, 'authorization') ?? '',
    );
    if (!match) return null;
    const shell = match[1] === 'shell';
    return {
      user: { sub: match[2], clientId: shell ? 'ds-shell' : 'an-app', shellClient: shell },
    };
  }
}

const person = (n: number, name: string) => ({
  sub: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`,
  name,
  email: `${name.split(' ')[0].toLowerCase()}@example.org`,
});
const P = {
  cm: person(11, 'Clara Manager'),
  cu: person(12, 'Cyril User'),
  sgmC40: person(13, 'Sasha C40'),
  sgmGcom: person(14, 'Sami GCoM'),
  adminC40: person(15, 'Ada C40'),
  outsider: person(16, 'Otto Outsider'),
};

/** Name and email from the identity service, faked: the people above. */
class TestProfiles extends IdentityProfileService {
  override async profile(user: ShellUser, authorization: string | undefined) {
    const found = Object.values(P).find((each) => each.sub === user.sub);
    return found ?? super.profile(user, authorization);
  }
}

const C40 = 'a0000000-0000-4000-8000-000000000001';
const GCOM = 'a0000000-0000-4000-8000-000000000002';
const RIVERTON = 'b0000000-0000-4000-8000-000000000001'; // C40 and GCoM
const PORT_ALDER = 'b0000000-0000-4000-8000-000000000002'; // GCoM

const as = (who: { sub: string }) => ({ Authorization: `Bearer shell:${who.sub}` });
const ADMIN = { Authorization: 'Bearer dev-fake-user' };

describe('Teams and roles (e2e)', () => {
  const db = createDatabase(process.env.DATABASE_URL!);
  let app: INestApplication<App>;
  let cuAssignment: string;

  const clean = async () => {
    await db.delete(teamChanges);
    await db.delete(stageViewers);
    await db.delete(appAccess);
    await db.delete(invitations);
    await db.delete(roleAssignments);
    await db.delete(networkMemberships);
    await db.delete(cityRecords);
    await db.delete(organisations);
    await db.delete(viewAs);
    await db.delete(people);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      providers: [TestUsers],
    })
      .overrideProvider(IdentityProfileService)
      .useClass(TestProfiles)
      .compile();
    app = configureApp(moduleRef.createNestApplication()) as INestApplication<App>;
    await app.init();
  });

  beforeEach(async () => {
    await clean();
    await db.insert(people).values([
      ...Object.values(P),
      { sub: DEV_FAKE_SUB, name: 'Dev User', email: 'dev.user@example.org' },
    ]);
    await db.insert(organisations).values([
      { id: C40, name: 'C40' },
      { id: GCOM, name: 'GCoM' },
    ]);
    await db.insert(cityRecords).values([
      { id: RIVERTON, name: 'Riverton', country: 'Meridia' },
      { id: PORT_ALDER, name: 'Port Alder', country: 'Meridia' },
    ]);
    await db.insert(networkMemberships).values([
      { cityRecordId: RIVERTON, organisationId: C40 },
      { cityRecordId: RIVERTON, organisationId: GCOM },
      { cityRecordId: PORT_ALDER, organisationId: GCOM },
    ]);
    const rows = await db
      .insert(roleAssignments)
      .values([
        { personSub: P.cm.sub, role: 'city-manager', cityRecordId: RIVERTON },
        { personSub: P.cu.sub, role: 'city-user', cityRecordId: RIVERTON },
        { personSub: P.sgmC40.sub, role: 'support-group-manager', organisationId: C40 },
        { personSub: P.sgmGcom.sub, role: 'support-group-manager', organisationId: GCOM },
        { personSub: P.adminC40.sub, role: 'organisation-admin', organisationId: C40 },
      ])
      .returning();
    cuAssignment = rows[1].id;
    await db.insert(appAccess).values({ roleAssignmentId: cuAssignment, application: 'ghgi' });
  });

  afterAll(async () => {
    await clean();
    await app.close();
    await db.$client.end();
  });

  const api = () => request(app.getHttpServer());

  it('shows each person only the cities they manage', async () => {
    const admin = await api().get('/team').set(ADMIN).expect(200);
    expect(admin.body.data.you.oefAdmin).toBe(true);
    expect(admin.body.data.cities.map((c: { name: string }) => c.name)).toEqual(['Port Alder', 'Riverton']);
    expect(admin.body.data.organisations).toHaveLength(2);

    const cm = await api().get('/team').set(as(P.cm)).expect(200);
    expect(cm.body.data.cities.map((c: { name: string }) => c.name)).toEqual(['Riverton']);
    expect(cm.body.data.organisations).toEqual([]);

    const sgm = await api().get('/team').set(as(P.sgmC40)).expect(200);
    expect(sgm.body.data.cities.map((c: { name: string }) => c.name)).toEqual(['Riverton']);
    expect(sgm.body.data.organisations.map((o: { name: string }) => o.name)).toEqual(['C40']);

    // A City User sees their own role and apps, not the team.
    const cu = await api().get('/team').set(as(P.cu)).expect(200);
    expect(cu.body.data.cities).toEqual([]);
    expect(cu.body.data.you.roles).toEqual([
      { role: 'city-user', scope: { kind: 'city', id: RIVERTON, name: 'Riverton' }, applications: ['ghgi'] },
    ]);
  });

  it('answers 404 for a city that isn’t yours, the same as for one that doesn’t exist', async () => {
    await api().get(`/team/cities/${PORT_ALDER}`).set(as(P.cm)).expect(404);
    await api().get(`/team/cities/${RIVERTON}`).set(as(P.cu)).expect(404);
    await api().get(`/team/cities/${PORT_ALDER}`).set(as(P.sgmC40)).expect(404);
    await api().get('/team/cities/b0000000-0000-4000-8000-000000000099').set(ADMIN).expect(404);
    await api()
      .post(`/team/cities/${PORT_ALDER}/invitations`)
      .set(as(P.cm))
      .send({ email: 'x@example.org', role: 'city-user' })
      .expect(404);
  });

  it('a City Manager invites a City User with apps, once, and the invitation becomes a role on their next visit', async () => {
    const city = await api().get(`/team/cities/${RIVERTON}`).set(as(P.cm)).expect(200);
    expect(city.body.data.can).toEqual({
      invite: ['city-manager', 'city-user'],
      changeRole: false,
      setApps: true,
      remove: true,
      manageStageViewers: true,
    });

    const invited = await api()
      .post(`/team/cities/${RIVERTON}/invitations`)
      .set(as(P.cm))
      .send({ email: ' Otto@Example.org ', role: 'city-user', applications: ['crva', 'ghgi', 'crva'] })
      .expect(201);
    expect(invited.body.data).toMatchObject({
      email: 'otto@example.org',
      role: 'city-user',
      applications: ['crva', 'ghgi'],
      invitedBy: { name: 'Clara Manager' },
    });
    await api()
      .post(`/team/cities/${RIVERTON}/invitations`)
      .set(as(P.cm))
      .send({ email: 'otto@example.org', role: 'city-manager' })
      .expect(409);
    // Someone who already has a role there.
    await api()
      .post(`/team/cities/${RIVERTON}/invitations`)
      .set(as(P.cm))
      .send({ email: P.cu.email, role: 'city-manager' })
      .expect(409);

    await api().get('/me').set(as(P.outsider)).expect(200);
    const after = await api().get(`/team/cities/${RIVERTON}`).set(as(P.cm)).expect(200);
    expect(after.body.data.invitations).toEqual([]);
    expect(after.body.data.members.find((m: { person: { sub: string } }) => m.person.sub === P.outsider.sub)).toMatchObject({
      role: 'city-user',
      applications: ['crva', 'ghgi'],
      addedBy: { name: 'Clara Manager' },
    });
    expect(after.body.data.changes.map((c: { action: string }) => c.action)).toEqual(['invitation-accepted', 'invited']);
  });

  it('a City Manager changes a City User’s apps and removes people, but doesn’t change roles or remove themselves', async () => {
    await api()
      .patch(`/team/assignments/${cuAssignment}`)
      .set(as(P.cm))
      .send({ role: 'city-manager' })
      .expect(403);
    const changed = await api()
      .patch(`/team/assignments/${cuAssignment}`)
      .set(as(P.cm))
      .send({ applications: ['cap', 'ghgi'] })
      .expect(200);
    expect(changed.body.data.applications).toEqual(['cap', 'ghgi']);

    const own = (await api().get(`/team/cities/${RIVERTON}`).set(as(P.cm))).body.data.members.find(
      (m: { you: boolean }) => m.you,
    );
    await api().delete(`/team/assignments/${own.assignmentId}`).set(as(P.cm)).expect(403);
    await api().delete(`/team/assignments/${cuAssignment}`).set(as(P.cm)).expect(204);
    await api().delete(`/team/assignments/${cuAssignment}`).set(as(P.cm)).expect(404);

    const log = (await api().get(`/team/cities/${RIVERTON}`).set(as(P.cm))).body.data.changes;
    expect(log.map((c: { action: string }) => c.action)).toEqual(['removed', 'apps-changed']);
    expect(log[1]).toMatchObject({
      actor: { name: 'Clara Manager' },
      subject: { name: 'Cyril User' },
      detail: { from: ['ghgi'], to: ['cap', 'ghgi'] },
    });
  });

  it('a City User manages no one', async () => {
    await api()
      .post(`/team/cities/${RIVERTON}/invitations`)
      .set(as(P.cu))
      .send({ email: 'y@example.org', role: 'city-user' })
      .expect(404);
    const cm = (await api().get(`/team/cities/${RIVERTON}`).set(as(P.cm))).body.data.members.find(
      (m: { role: string }) => m.role === 'city-manager',
    );
    await api().delete(`/team/assignments/${cm.assignmentId}`).set(as(P.cu)).expect(404);
  });

  it('a Support Group Manager changes roles in their network’s cities, and not the stages', async () => {
    const changed = await api()
      .patch(`/team/assignments/${cuAssignment}`)
      .set(as(P.sgmC40))
      .send({ role: 'city-manager' })
      .expect(200);
    expect(changed.body.data).toMatchObject({ role: 'city-manager', applications: [] });
    // Not a role of a city.
    await api()
      .patch(`/team/assignments/${cuAssignment}`)
      .set(as(P.sgmC40))
      .send({ role: 'organisation-admin' })
      .expect(400);
    await api()
      .post(`/team/cities/${RIVERTON}/stage-viewers`)
      .set(as(P.sgmC40))
      .send({ sub: P.sgmC40.sub })
      .expect(403);
    // Not their network's city.
    await api()
      .post(`/team/cities/${PORT_ALDER}/invitations`)
      .set(as(P.sgmC40))
      .send({ email: 'z@example.org', role: 'city-manager' })
      .expect(404);
  });

  it('only the city’s City Managers let a Support Group Manager of its networks see its stages', async () => {
    await api().post(`/team/cities/${RIVERTON}/stage-viewers`).set(ADMIN).send({ sub: P.sgmC40.sub }).expect(403);
    await api().post(`/team/cities/${RIVERTON}/stage-viewers`).set(as(P.cm)).send({ sub: P.outsider.sub }).expect(400);
    await api().post(`/team/cities/${RIVERTON}/stage-viewers`).set(as(P.cm)).send({ sub: P.sgmGcom.sub }).expect(204);
    await api().post(`/team/cities/${RIVERTON}/stage-viewers`).set(as(P.cm)).send({ sub: P.sgmGcom.sub }).expect(409);

    const city = (await api().get(`/team/cities/${RIVERTON}`).set(as(P.cm))).body.data;
    expect(city.stageViewers).toMatchObject([{ person: { name: 'Sami GCoM' }, organisation: { name: 'GCoM' } }]);
    expect(city.stageViewerCandidates.map((c: { person: { name: string } }) => c.person.name)).toEqual(['Sasha C40']);

    await api().delete(`/team/cities/${RIVERTON}/stage-viewers/${P.sgmGcom.sub}`).set(as(P.cm)).expect(204);
    await api().delete(`/team/cities/${RIVERTON}/stage-viewers/${P.sgmGcom.sub}`).set(as(P.cm)).expect(404);
  });

  it('an Organisation Admin adds Support Group Managers, and only the Tech Team adds Organisation Admins', async () => {
    await api()
      .post(`/team/organisations/${C40}/invitations`)
      .set(as(P.adminC40))
      .send({ email: 'new.sgm@example.org', role: 'support-group-manager' })
      .expect(201);
    await api()
      .post(`/team/organisations/${C40}/invitations`)
      .set(as(P.adminC40))
      .send({ email: 'new.admin@example.org', role: 'organisation-admin' })
      .expect(403);
    await api()
      .post(`/team/organisations/${C40}/invitations`)
      .set(as(P.sgmC40))
      .send({ email: 'new.sgm2@example.org', role: 'support-group-manager' })
      .expect(403);
    await api()
      .post(`/team/organisations/${GCOM}/invitations`)
      .set(as(P.adminC40))
      .send({ email: 'new.sgm3@example.org', role: 'support-group-manager' })
      .expect(404);
    await api()
      .post(`/team/organisations/${C40}/invitations`)
      .set(ADMIN)
      .send({ email: 'new.admin@example.org', role: 'organisation-admin' })
      .expect(201);

    const organisation = (await api().get(`/team/organisations/${C40}`).set(as(P.adminC40))).body.data;
    expect(organisation.invitations.map((i: { email: string }) => i.email).sort()).toEqual([
      'new.admin@example.org',
      'new.sgm@example.org',
    ]);
    expect(organisation.cities.map((c: { name: string }) => c.name)).toEqual(['Riverton']);
    // The Organisation Admin can't withdraw the one to an admin.
    const toAdmin = organisation.invitations.find((i: { role: string }) => i.role === 'organisation-admin');
    await api().delete(`/team/invitations/${toAdmin.id}`).set(as(P.adminC40)).expect(403);
    await api().delete(`/team/invitations/${toAdmin.id}`).set(ADMIN).expect(204);
    await api().delete(`/team/invitations/${toAdmin.id}`).set(ADMIN).expect(409);
  });

  it('refuses changes while viewing as someone, an app’s token, and a bad body', async () => {
    await api().post('/me/view-as').set(ADMIN).send({ sub: P.cm.sub }).expect(201);
    await api()
      .post(`/team/cities/${RIVERTON}/invitations`)
      .set(ADMIN)
      .send({ email: 'v@example.org', role: 'city-user' })
      .expect(409);
    await api().delete('/me/view-as').set(ADMIN).expect(204);

    await api().get('/team').set({ Authorization: `Bearer app:${P.cm.sub}` }).expect(403);
    await api().get('/team').expect(401);
    await api()
      .post(`/team/cities/${RIVERTON}/invitations`)
      .set(as(P.cm))
      .send({ email: 'not an email', role: 'city-user' })
      .expect(400);
    await api()
      .post(`/team/cities/${RIVERTON}/invitations`)
      .set(as(P.cm))
      .send({ email: 'w@example.org', role: 'city-user', applications: ['report'] })
      .expect(400);
    await api().get('/team/cities/not-an-id').set(ADMIN).expect(400);
  });
});
