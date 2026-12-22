import { z } from 'zod';
import {
  CITY_ROLES,
  type CityPowers,
  type CityRole,
  type CityStanding,
  ORGANISATION_ROLES,
  type OrganisationPowers,
  type OrganisationRole,
  type OrganisationStanding,
  PLAN_APPS,
  type PlanApp,
  type Role,
} from './team.rules.ts';

export const idSchema = z.uuid('Not an id');

// Trimmed and lower-cased first, then checked.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Enter an email address, such as name@example.org.'));

const applications = z
  .array(z.enum(PLAN_APPS))
  .max(PLAN_APPS.length)
  .transform((apps) => [...new Set(apps)]);

/** POST /team/cities/:id/invitations. `applications` are a City User's Plan apps. */
export const inviteToCitySchema = z.strictObject({
  email,
  role: z.enum(CITY_ROLES),
  applications: applications.default([]),
});
export type InviteToCity = z.infer<typeof inviteToCitySchema>;

/** POST /team/organisations/:id/invitations. */
export const inviteToOrganisationSchema = z.strictObject({
  email,
  role: z.enum(ORGANISATION_ROLES),
});
export type InviteToOrganisation = z.infer<typeof inviteToOrganisationSchema>;

/** PATCH /team/assignments/:id: a new role, new apps, or both. */
export const changeAssignmentSchema = z
  .strictObject({
    role: z.enum([...CITY_ROLES, ...ORGANISATION_ROLES]).optional(),
    applications: applications.optional(),
  })
  .refine(
    (body) => body.role !== undefined || body.applications !== undefined,
    'Send a role or apps.',
  );
export type ChangeAssignment = z.infer<typeof changeAssignmentSchema>;

/** POST /team/cities/:id/stage-viewers. */
export const addStageViewerSchema = z.strictObject({
  sub: z.string().trim().min(1).max(64),
});
export type AddStageViewer = z.infer<typeof addStageViewerSchema>;

// ---- Answers

export interface PersonRef {
  sub: string | null;
  name: string | null;
  email: string | null;
}

export interface NetworkRef {
  id: string;
  name: string;
}

export interface YourRole {
  role: Role;
  scope: { kind: 'city' | 'organisation'; id: string; name: string };
  /** A City User's Plan apps. */
  applications: PlanApp[];
}

/** GET /team: what the caller can see, and their own roles. */
export interface TeamOverview {
  you: { sub: string; name: string | null; email: string | null; oefAdmin: boolean; roles: YourRole[] };
  cities: {
    id: string;
    name: string;
    country: string;
    networks: NetworkRef[];
    members: number;
    invited: number;
  }[];
  organisations: { id: string; name: string; kind: string; members: number }[];
}

export interface Member {
  assignmentId: string;
  person: PersonRef & { lastSeenAt: string | null };
  role: Role;
  /** A City User's Plan apps. Empty for everyone else. */
  applications: PlanApp[];
  since: string;
  addedBy: PersonRef | null;
  you: boolean;
}

export interface PendingInvitation {
  id: string;
  email: string;
  role: Role;
  applications: PlanApp[];
  invitedAt: string;
  invitedBy: PersonRef | null;
}

export interface TeamChange {
  id: string;
  at: string;
  actor: PersonRef | null;
  subject: PersonRef;
  action: string;
  detail: Record<string, unknown>;
}

export interface Supporter {
  person: PersonRef;
  role: OrganisationRole;
  organisation: NetworkRef;
}

/** GET /team/cities/:id. */
export interface CityTeam {
  city: { id: string; name: string; country: string; networks: NetworkRef[] };
  standings: CityStanding[];
  can: Omit<CityPowers, 'seeTeam'>;
  members: Member[];
  invitations: PendingInvitation[];
  /** Support Group Managers the city lets see its stages. */
  stageViewers: { person: PersonRef; organisation: NetworkRef | null; addedAt: string; addedBy: PersonRef | null }[];
  /** The Support Group Managers a City Manager can add: those of the city's networks, not added yet. */
  stageViewerCandidates: Supporter[];
  /** Support Group Managers and Organisation Admins of the city's networks. */
  supporters: Supporter[];
  changes: TeamChange[];
}

/** GET /team/organisations/:id. */
export interface OrganisationTeam {
  organisation: { id: string; name: string; kind: string };
  standings: OrganisationStanding[];
  can: Omit<OrganisationPowers, 'seeTeam'>;
  members: Member[];
  invitations: PendingInvitation[];
  cities: { id: string; name: string; country: string }[];
  changes: TeamChange[];
}

export type { CityRole, OrganisationRole, PlanApp, Role };
