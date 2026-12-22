import { eq, sql } from 'drizzle-orm';
import type { Database } from './database.ts';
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
} from './schema.ts';

/**
 * EXAMPLE DATA for teams and roles, so the screens can be tried: the two city
 * networks of the roles proposal, four fictional cities in Meridia (the
 * Prototype Lab's fictional country; Riverton is its city), one per case of
 * the proposal's "stages by network" table (C40 and GCoM, GCoM only, C40 only,
 * no network), and fictional people at example.org. Their history follows the
 * proposal's rules: Organisation Admins add Support Group Managers, who invite
 * City Managers, who invite City Users and choose their apps.
 *
 * The local City user (DEMO_USER_EMAIL, Elena Vidal) is a City Manager of
 * Riverton: a role if she has signed in already, an invitation she accepts on
 * her next visit otherwise.
 *
 * Written once, on a database with no organisation; after that it is yours to
 * change, and running the seed again leaves it alone.
 */

const ids = {
  c40: 'c4000000-0000-4000-8000-000000000001',
  gcom: 'c4000000-0000-4000-8000-000000000002',
  riverton: 'c1700000-0000-4000-8000-000000000001',
  portAlder: 'c1700000-0000-4000-8000-000000000002',
  lakemont: 'c1700000-0000-4000-8000-000000000003',
  saltmere: 'c1700000-0000-4000-8000-000000000004',
};

const person = (n: number, name: string, email: string, lastSeen: string) => ({
  sub: `e0000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  name,
  email,
  firstSeenAt: new Date('2026-11-30T09:00:00Z'),
  lastSeenAt: new Date(lastSeen),
});

const p = {
  ingrid: person(1, 'Ingrid Solberg', 'ingrid.solberg@example.org', '2026-12-21T16:20:00Z'),
  pedro: person(2, 'Pedro Alves', 'pedro.alves@example.org', '2026-12-19T11:05:00Z'),
  lucas: person(3, 'Lucas Moreau', 'lucas.moreau@example.org', '2026-12-22T08:40:00Z'),
  fatima: person(4, 'Fatima Rahman', 'fatima.rahman@example.org', '2026-12-22T10:15:00Z'),
  ravi: person(5, 'Ravi Menon', 'ravi.menon@example.org', '2026-12-22T09:30:00Z'),
  tomas: person(6, 'Tomás Herrera', 'tomas.herrera@example.org', '2026-12-21T14:00:00Z'),
  aiko: person(7, 'Aiko Brandt', 'aiko.brandt@example.org', '2026-12-18T15:45:00Z'),
  mariana: person(8, 'Mariana Costa', 'mariana.costa@example.org', '2026-12-20T13:10:00Z'),
  kwame: person(9, 'Kwame Asante', 'kwame.asante@example.org', '2026-12-17T10:30:00Z'),
  hannah: person(10, 'Hannah Lind', 'hannah.lind@example.org', '2026-12-16T12:00:00Z'),
};

const day = (date: string, time = '10:00') => new Date(`2026-${date}T${time}:00Z`);

type Change = typeof teamChanges.$inferInsert;

export async function seedTeam(
  db: Database,
  demoUserEmail: string,
): Promise<string> {
  const [existing] = await db.select({ id: organisations.id }).from(organisations).limit(1);
  if (existing) return 'Team seed: organisations exist already, left as they are.';

  return db.transaction(async (tx) => {
    await tx.insert(organisations).values([
      { id: ids.c40, name: 'C40', kind: 'network', createdAt: day('11-30') },
      { id: ids.gcom, name: 'GCoM', kind: 'network', createdAt: day('11-30') },
    ]);
    await tx.insert(cityRecords).values([
      { id: ids.riverton, name: 'Riverton', country: 'Meridia', createdAt: day('11-30') },
      { id: ids.portAlder, name: 'Port Alder', country: 'Meridia', createdAt: day('11-30') },
      { id: ids.lakemont, name: 'Lakemont', country: 'Meridia', createdAt: day('11-30') },
      { id: ids.saltmere, name: 'Saltmere', country: 'Meridia', createdAt: day('11-30') },
    ]);
    await tx.insert(networkMemberships).values([
      { cityRecordId: ids.riverton, organisationId: ids.c40 },
      { cityRecordId: ids.riverton, organisationId: ids.gcom },
      { cityRecordId: ids.portAlder, organisationId: ids.gcom },
      { cityRecordId: ids.lakemont, organisationId: ids.c40 },
    ]);
    await tx.insert(people).values(Object.values(p)).onConflictDoNothing();

    const changes: Change[] = [];
    /** A role someone invited and the person accepted, with both log entries. */
    const role = async (
      who: { sub: string; email: string },
      value: string,
      scope: { city?: string; organisation?: string },
      by: { sub: string },
      invitedOn: Date,
      acceptedOn: Date,
      apps: string[] = [],
    ) => {
      const where = { cityRecordId: scope.city ?? null, organisationId: scope.organisation ?? null };
      const [assignment] = await tx
        .insert(roleAssignments)
        .values({ personSub: who.sub, role: value, ...where, createdBy: by.sub, createdAt: acceptedOn, updatedAt: acceptedOn })
        .returning();
      if (apps.length) {
        await tx.insert(appAccess).values(
          apps.map((application) => ({ roleAssignmentId: assignment.id, application, createdBy: by.sub, createdAt: acceptedOn })),
        );
      }
      changes.push(
        { at: invitedOn, actorSub: by.sub, ...where, subjectEmail: who.email, action: 'invited', detail: { role: value, applications: apps } },
        { at: acceptedOn, actorSub: null, ...where, subjectSub: who.sub, subjectEmail: who.email, action: 'invitation-accepted', detail: { role: value } },
      );
      return assignment;
    };

    // The networks' staff. The Tech Team set up the two Organisation Admins
    // with the networks (no one invited them, so no log entry).
    await tx.insert(roleAssignments).values([
      { personSub: p.ingrid.sub, role: 'organisation-admin', organisationId: ids.c40, createdAt: day('11-30'), updatedAt: day('11-30') },
      { personSub: p.pedro.sub, role: 'organisation-admin', organisationId: ids.gcom, createdAt: day('11-30'), updatedAt: day('11-30') },
    ]);
    await role(p.lucas, 'support-group-manager', { organisation: ids.c40 }, p.ingrid, day('12-01', '09:10'), day('12-01', '11:30'));
    await role(p.fatima, 'support-group-manager', { organisation: ids.gcom }, p.pedro, day('12-01', '10:00'), day('12-01', '14:20'));

    // Riverton (C40 and GCoM).
    await role(p.ravi, 'city-manager', { city: ids.riverton }, p.lucas, day('12-02', '09:00'), day('12-02', '16:45'));
    const tomas = await role(p.tomas, 'city-user', { city: ids.riverton }, p.ravi, day('12-03', '10:20'), day('12-03', '13:05'), ['ghgi']);
    await role(p.aiko, 'city-user', { city: ids.riverton }, p.ravi, day('12-05', '15:00'), day('12-08', '09:40'), ['ghgi']);
    await tx.insert(appAccess).values({ roleAssignmentId: tomas.id, application: 'crva', createdBy: p.ravi.sub, createdAt: day('12-09', '11:15') });
    changes.push({ at: day('12-09', '11:15'), actorSub: p.ravi.sub, cityRecordId: ids.riverton, subjectSub: p.tomas.sub, action: 'apps-changed', detail: { from: ['ghgi'], to: ['crva', 'ghgi'] } });
    await tx.insert(stageViewers).values({ cityRecordId: ids.riverton, personSub: p.fatima.sub, addedBy: p.ravi.sub, addedAt: day('12-10', '10:30') });
    changes.push({ at: day('12-10', '10:30'), actorSub: p.ravi.sub, cityRecordId: ids.riverton, subjectSub: p.fatima.sub, action: 'stage-viewer-added', detail: { organisation: 'GCoM' } });
    await tx.insert(invitations).values({ email: 'jonas.weber@example.org', role: 'city-user', cityRecordId: ids.riverton, applications: ['cap'], createdBy: p.ravi.sub, createdAt: day('12-18', '14:30') });
    changes.push({ at: day('12-18', '14:30'), actorSub: p.ravi.sub, cityRecordId: ids.riverton, subjectEmail: 'jonas.weber@example.org', action: 'invited', detail: { role: 'city-user', applications: ['cap'] } });

    // The local City user: Riverton's second City Manager.
    const email = demoUserEmail.toLowerCase();
    const [elena] = await tx.select().from(people).where(eq(sql`lower(${people.email})`, email));
    if (elena) {
      await role({ sub: elena.sub, email }, 'city-manager', { city: ids.riverton }, p.lucas, day('12-04', '09:30'), day('12-04', '12:00'));
    } else {
      await tx.insert(invitations).values({ email, role: 'city-manager', cityRecordId: ids.riverton, createdBy: p.lucas.sub, createdAt: day('12-04', '09:30') });
      changes.push({ at: day('12-04', '09:30'), actorSub: p.lucas.sub, cityRecordId: ids.riverton, subjectEmail: email, action: 'invited', detail: { role: 'city-manager', applications: [] } });
    }

    // Port Alder (GCoM).
    await role(p.mariana, 'city-manager', { city: ids.portAlder }, p.fatima, day('12-02', '11:00'), day('12-02', '15:20'));
    await role(p.kwame, 'city-user', { city: ids.portAlder }, p.mariana, day('12-07', '10:00'), day('12-07', '17:30'), ['cap', 'ghgi']);

    // Lakemont (C40). Saltmere (no network) has no one yet.
    await role(p.hannah, 'city-manager', { city: ids.lakemont }, p.lucas, day('12-11', '09:45'), day('12-11', '10:30'));

    await tx.insert(teamChanges).values(changes);
    return `Team seed: 2 networks, 4 example cities, ${Object.keys(p).length} example people.`;
  });
}
