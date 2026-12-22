/**
 * Who may do what with a team, from the MVP proposal for roles, permissions
 * and stages (18 Dec 2026). Pure functions: the service calls them on every
 * request, with the caller's roles read from the database, so a check never
 * rests on what the page showed.
 *
 *  - City Manager: invites City Managers and City Users to their city and
 *    chooses a City User's apps; withdraws access; adds or removes a named
 *    Support Group Manager who sees the stages of the city's products.
 *  - Support Group Manager: invites City Managers and City Users to the cities
 *    they support, and manages those users (changes a role, removes them).
 *  - Organisation Admin: what a Support Group Manager does, for their
 *    network's cities, and adds the network's Support Group Managers.
 *  - OEF Admin (the Digital Service Tech Team): runs the service, so manages
 *    every city and adds Organisation Admins.
 *  - City User: edits the apps they were given. Manages no one.
 *
 * Choices the proposal leaves open, made here so the screens can be tried:
 *  - a City Manager doesn't change roles (the proposal lists that for Support
 *    Group Managers), but can remove someone from the city;
 *  - whoever may invite a City User chooses their apps, and can change them;
 *  - nobody changes their own role or removes themselves;
 *  - only the city's City Managers decide who sees its stages: not its
 *    network, not the Tech Team.
 */

export const CITY_ROLES = ['city-manager', 'city-user'] as const;
export const ORGANISATION_ROLES = [
  'support-group-manager',
  'organisation-admin',
] as const;
export const ROLES = [...CITY_ROLES, ...ORGANISATION_ROLES] as const;

export type CityRole = (typeof CITY_ROLES)[number];
export type OrganisationRole = (typeof ORGANISATION_ROLES)[number];
export type Role = (typeof ROLES)[number];

/** The Plan apps a City Manager chooses for a City User (ds-data-architecture's Application taxonomy). Report is always visible. */
export const PLAN_APPS = ['ghgi', 'crva', 'cap'] as const;
export type PlanApp = (typeof PLAN_APPS)[number];

export const isCityRole = (role: string): role is CityRole =>
  (CITY_ROLES as readonly string[]).includes(role);
export const isOrganisationRole = (role: string): role is OrganisationRole =>
  (ORGANISATION_ROLES as readonly string[]).includes(role);

/** One of the caller's roles, as stored. */
export interface Holding {
  role: Role;
  cityRecordId: string | null;
  organisationId: string | null;
}

export interface Actor {
  sub: string;
  /** OEF Admin: SHELL_ADMIN_EMAILS until the role is a row (CC-1428). */
  oefAdmin: boolean;
  holdings: Holding[];
}

/** A city and the networks it belongs to. */
export interface CityScope {
  id: string;
  networkIds: string[];
}

/** Why the caller has a say over a city. A person can have more than one. */
export type CityStanding =
  | 'oef-admin'
  | 'organisation-admin'
  | 'support-group-manager'
  | 'city-manager'
  | 'city-user';

export function cityStandings(actor: Actor, city: CityScope): CityStanding[] {
  const standings = new Set<CityStanding>();
  if (actor.oefAdmin) standings.add('oef-admin');
  for (const holding of actor.holdings) {
    if (holding.cityRecordId === city.id) standings.add(holding.role as CityRole);
    if (
      holding.organisationId &&
      city.networkIds.includes(holding.organisationId)
    ) {
      standings.add(holding.role as OrganisationRole);
    }
  }
  return [...standings];
}

export interface CityPowers {
  /** Sees the city's team, its invitations, who supports it and its changes. */
  seeTeam: boolean;
  /** The roles the caller may invite to the city. */
  invite: CityRole[];
  changeRole: boolean;
  setApps: boolean;
  remove: boolean;
  /** Adds and removes the Support Group Managers who see the city's stages. */
  manageStageViewers: boolean;
}

const NO_CITY_POWERS: CityPowers = {
  seeTeam: false,
  invite: [],
  changeRole: false,
  setApps: false,
  remove: false,
  manageStageViewers: false,
};

export function cityPowers(actor: Actor, city: CityScope): CityPowers {
  const standings = cityStandings(actor, city);
  const staff = standings.some((standing) =>
    ['oef-admin', 'organisation-admin', 'support-group-manager'].includes(
      standing,
    ),
  );
  const manager = standings.includes('city-manager');
  if (!staff && !manager) return NO_CITY_POWERS;
  return {
    seeTeam: true,
    invite: ['city-manager', 'city-user'],
    changeRole: staff,
    setApps: true,
    remove: true,
    manageStageViewers: manager,
  };
}

/** Why the caller has a say over an organisation. */
export type OrganisationStanding =
  | 'oef-admin'
  | 'organisation-admin'
  | 'support-group-manager';

export function organisationStandings(
  actor: Actor,
  organisationId: string,
): OrganisationStanding[] {
  const standings = new Set<OrganisationStanding>();
  if (actor.oefAdmin) standings.add('oef-admin');
  for (const holding of actor.holdings) {
    if (holding.organisationId === organisationId) {
      standings.add(holding.role as OrganisationRole);
    }
  }
  return [...standings];
}

export interface OrganisationPowers {
  /** Sees the organisation's people, its cities and its changes. */
  seeTeam: boolean;
  invite: OrganisationRole[];
  /** The roles of the people the caller may remove. */
  remove: OrganisationRole[];
  /** Between Support Group Manager and Organisation Admin: the Tech Team only. */
  changeRole: boolean;
}

export function organisationPowers(
  actor: Actor,
  organisationId: string,
): OrganisationPowers {
  const standings = organisationStandings(actor, organisationId);
  if (standings.includes('oef-admin')) {
    return {
      seeTeam: true,
      invite: ['support-group-manager', 'organisation-admin'],
      remove: ['support-group-manager', 'organisation-admin'],
      changeRole: true,
    };
  }
  if (standings.includes('organisation-admin')) {
    return {
      seeTeam: true,
      invite: ['support-group-manager'],
      remove: ['support-group-manager'],
      changeRole: false,
    };
  }
  return {
    seeTeam: standings.length > 0,
    invite: [],
    remove: [],
    changeRole: false,
  };
}
