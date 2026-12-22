import {
  type Actor,
  cityPowers,
  cityStandings,
  type Holding,
  organisationPowers,
} from './team.rules.ts';

const C40 = 'org-c40';
const GCOM = 'org-gcom';
const RIVERTON = { id: 'city-riverton', networkIds: [C40, GCOM] };
const PORT_ALDER = { id: 'city-port-alder', networkIds: [GCOM] };
const SALTMERE = { id: 'city-saltmere', networkIds: [] };

const actor = (holdings: Holding[], oefAdmin = false): Actor => ({
  sub: 'someone',
  oefAdmin,
  holdings,
});
const inCity = (role: Holding['role'], cityRecordId: string): Holding => ({
  role,
  cityRecordId,
  organisationId: null,
});
const inOrganisation = (
  role: Holding['role'],
  organisationId: string,
): Holding => ({ role, cityRecordId: null, organisationId });

describe('team rules', () => {
  it('a City Manager invites City Managers and City Users, chooses apps and decides who sees the stages, but does not change roles', () => {
    const powers = cityPowers(actor([inCity('city-manager', RIVERTON.id)]), RIVERTON);
    expect(powers).toEqual({
      seeTeam: true,
      invite: ['city-manager', 'city-user'],
      changeRole: false,
      setApps: true,
      remove: true,
      manageStageViewers: true,
    });
  });

  it('a City Manager has no say over another city', () => {
    expect(cityPowers(actor([inCity('city-manager', RIVERTON.id)]), PORT_ALDER).seeTeam).toBe(false);
  });

  it('a City User manages no one, not even in their own city', () => {
    const powers = cityPowers(actor([inCity('city-user', RIVERTON.id)]), RIVERTON);
    expect(powers.seeTeam).toBe(false);
    expect(powers.invite).toEqual([]);
  });

  it('a Support Group Manager manages the cities of their network, and not the stages', () => {
    const sgm = actor([inOrganisation('support-group-manager', GCOM)]);
    expect(cityPowers(sgm, PORT_ALDER)).toMatchObject({
      seeTeam: true,
      invite: ['city-manager', 'city-user'],
      changeRole: true,
      manageStageViewers: false,
    });
    expect(cityPowers(sgm, RIVERTON).seeTeam).toBe(true);
    expect(cityPowers(sgm, SALTMERE).seeTeam).toBe(false);
  });

  it('a Support Group Manager of another network has no say', () => {
    const sgm = actor([inOrganisation('support-group-manager', C40)]);
    expect(cityPowers(sgm, PORT_ALDER).seeTeam).toBe(false);
  });

  it('the Tech Team manages every city, but only the city decides who sees its stages', () => {
    const tech = actor([], true);
    for (const city of [RIVERTON, PORT_ALDER, SALTMERE]) {
      expect(cityPowers(tech, city)).toMatchObject({ seeTeam: true, changeRole: true, manageStageViewers: false });
    }
  });

  it('powers add up: a Support Group Manager who is also a City Manager there decides on the stages', () => {
    const both = actor([inOrganisation('support-group-manager', GCOM), inCity('city-manager', PORT_ALDER.id)]);
    expect(cityStandings(both, PORT_ALDER).sort()).toEqual(['city-manager', 'support-group-manager']);
    expect(cityPowers(both, PORT_ALDER)).toMatchObject({ changeRole: true, manageStageViewers: true });
  });

  it('an Organisation Admin adds Support Group Managers, never other admins', () => {
    const admin = actor([inOrganisation('organisation-admin', C40)]);
    expect(organisationPowers(admin, C40)).toEqual({
      seeTeam: true,
      invite: ['support-group-manager'],
      remove: ['support-group-manager'],
      changeRole: false,
    });
    expect(organisationPowers(admin, GCOM).seeTeam).toBe(false);
  });

  it('a Support Group Manager sees their organisation and changes nothing in it', () => {
    expect(organisationPowers(actor([inOrganisation('support-group-manager', C40)]), C40)).toEqual({
      seeTeam: true,
      invite: [],
      remove: [],
      changeRole: false,
    });
  });

  it('only the Tech Team adds Organisation Admins', () => {
    expect(organisationPowers(actor([], true), GCOM).invite).toEqual([
      'support-group-manager',
      'organisation-admin',
    ]);
    expect(organisationPowers(actor([inCity('city-manager', PORT_ALDER.id)]), GCOM).seeTeam).toBe(false);
  });
});
