// The shell API (api/): the App Registry and the signed-in user.

const API_URL = (process.env.SHELL_API_URL ?? 'http://localhost:3001').replace(/\/+$/, '');

export type Stage = 'Plan' | 'Implement' | 'Monitor' | 'Report' | 'Across the journey' | 'Other';

export interface ShellApp {
  id: string;
  name: string;
  tagline: string;
  stage: Stage;
  workstream: string;
  ownerSquad: string;
  status: 'live' | 'in-design';
  version: string;
  entryUrl: string | null;
  launchMode: 'link' | 'embedded';
  oidcClientId: string;
  requiredPermission: string;
  icon: string | null;
  healthUrl: string | null;
  frontchannelLogoutUrl: string | null;
  manifestUrl: string | null;
  source: 'seed' | 'manifest';
  sortOrder: number;
  installedAt: string;
  updatedAt: string;
}

export interface ViewingAs {
  sub: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  startedAt: string;
  endsAt: string;
}

export interface Me {
  sub: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  devFake: boolean;
  /** Set while this OEF admin views Digital Service as someone, read only. */
  viewingAs: ViewingAs | null;
}

/** Someone who has used Digital Service (GET /people, OEF admins only). */
export interface Person {
  sub: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  lastSeenAt: string;
}

/**
 * Who a shell page is for: the signed-in person, or, while an OEF admin views
 * as someone, that someone (and the admin as `actor`).
 */
export interface PageViewer {
  user: { name: string | null; email: string | null };
  actor: { name: string | null; email: string | null } | null;
  isAdmin: boolean;
}

export function pageViewer(me: Me | null, signedIn: { name: string | null; email: string | null }): PageViewer {
  if (me?.viewingAs) {
    return {
      user: { name: me.viewingAs.name, email: me.viewingAs.email },
      actor: { name: me.name, email: me.email },
      // Viewing is read only, so no admin powers, even when viewing as an admin.
      isAdmin: false,
    };
  }
  return { user: { name: me?.name ?? signedIn.name, email: me?.email ?? signedIn.email }, actor: null, isAdmin: Boolean(me?.isAdmin) };
}

export const STAGES: Stage[] = ['Plan', 'Implement', 'Monitor', 'Report', 'Across the journey', 'Other'];

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...rest,
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        ...(rest.body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(503, 'The Digital Service API can’t be reached.');
  }
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as { data?: T; message?: string | string[]; errors?: string[] } | null;
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(' ') : (body?.message ?? response.statusText);
    throw new ApiError(response.status, message, body?.errors ?? []);
  }
  return body?.data as T;
}

/** Every app in the registry, in launcher order. Public. */
export function listApps(): Promise<ShellApp[]> {
  return call<ShellApp[]>('/apps');
}

export function getMe(token: string): Promise<Me> {
  return call<Me>('/me', { token });
}

export function listPeople(token: string): Promise<Person[]> {
  return call<Person[]>('/people', { token });
}

export function startViewAs(token: string, sub: string): Promise<ViewingAs> {
  return call<ViewingAs>('/me/view-as', { method: 'POST', token, body: JSON.stringify({ sub }) });
}

export function stopViewAs(token: string): Promise<void> {
  return call<void>('/me/view-as', { method: 'DELETE', token });
}

export function installApp(token: string, manifestUrl: string, stage: Stage): Promise<ShellApp> {
  return call<ShellApp>('/apps', { method: 'POST', token, body: JSON.stringify({ manifestUrl, stage }) });
}

export function setAppStatus(token: string, id: string, status: ShellApp['status']): Promise<ShellApp> {
  return call<ShellApp>(`/apps/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: JSON.stringify({ status }) });
}

export function setAppStage(token: string, id: string, stage: Stage): Promise<ShellApp> {
  return call<ShellApp>(`/apps/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: JSON.stringify({ stage }) });
}

export function removeApp(token: string, id: string): Promise<void> {
  return call<void>(`/apps/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

export function groupByStage(apps: ShellApp[]): { stage: Stage; apps: ShellApp[] }[] {
  return STAGES.map((stage) => ({ stage, apps: apps.filter((app) => app.stage === stage) })).filter((group) => group.apps.length > 0);
}

/** "Plan." but "Across the journey", as in the Prototype Lab; "Other" is ours, for apps outside the journey's steps. */
export function stageHeading(stage: Stage): string {
  return stage.includes(' ') || stage === 'Other' ? stage : `${stage}.`;
}

/** What each step is for, under its heading on the landing and the home (the Prototype Lab's words; "Other" is ours). */
export const STAGE_TEXT: Record<Stage, string> = {
  Plan: 'Dedicated tools to design your city’s climate action.',
  Implement: 'Bring your city’s plan into action.',
  Monitor: 'Track your progress and show it to the world.',
  Report: 'Report on your climate action progress.',
  'Across the journey': 'Guidance for every step.',
  Other: 'Apps that don’t belong to one step of the journey.',
};

// ---- Self-service apps (/developer/*): a developer's own apps, and the Tech Team's review.

/** An app's sign-in in the identity service, as the developer sees it. */
export interface DeveloperClient {
  clientId: string;
  redirectUris: string[];
  name: Record<string, string>;
  description: Record<string, string>;
  logoUri: string | null;
  created: string;
  /** In testing, only the developer who registered it can sign in. */
  testing: boolean;
}

export type RequestStatus = 'waiting' | 'published' | 'declined' | 'taken-down' | 'withdrawn';

export interface PublishRequest {
  id: string;
  clientId: string;
  appId: string;
  appName: string;
  tagline: string | null;
  icon: string | null;
  stage: Stage;
  appUrl: string;
  manifestUrl: string;
  developer: { sub: string; email: string | null; name: string | null };
  organization: string | null;
  purpose: string | null;
  status: RequestStatus;
  review: 'review' | 'direct';
  reason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface DeveloperApp {
  client: DeveloperClient;
  request: PublishRequest | null;
  onHome: { id: string; stage: Stage; status: 'live' | 'in-design' } | null;
}

export interface DeveloperOverview {
  developer: { sub: string; email: string | null; name: string | null; approved: boolean; approvedAt: string | null };
  apps: DeveloperApp[];
}

export interface ReviewQueue {
  waiting: PublishRequest[];
  published: PublishRequest[];
  closed: PublishRequest[];
}

export interface NewAppInput {
  name: string;
  description?: string;
  logoUri?: string;
  redirectUris: string[];
}

export interface PublishInput {
  appUrl: string;
  stage: Stage;
  organization?: string;
  purpose?: string;
}

export function getDeveloperApps(token: string): Promise<DeveloperOverview> {
  return call<DeveloperOverview>('/developer/apps', { token });
}

export function registerDeveloperApp(token: string, input: NewAppInput): Promise<DeveloperClient & { secret: string }> {
  return call<DeveloperClient & { secret: string }>('/developer/apps', { method: 'POST', token, body: JSON.stringify(input) });
}

export function newDeveloperAppSecret(token: string, clientId: string): Promise<{ clientId: string; secret: string }> {
  return call(`/developer/apps/${encodeURIComponent(clientId)}/secret`, { method: 'POST', token });
}

export function deleteDeveloperApp(token: string, clientId: string): Promise<void> {
  return call<void>(`/developer/apps/${encodeURIComponent(clientId)}`, { method: 'DELETE', token });
}

export function publishDeveloperApp(
  token: string,
  clientId: string,
  input: PublishInput,
): Promise<{ published: boolean; request: PublishRequest }> {
  return call(`/developer/apps/${encodeURIComponent(clientId)}/publish`, { method: 'POST', token, body: JSON.stringify(input) });
}

export function getReviewQueue(token: string): Promise<ReviewQueue> {
  return call<ReviewQueue>('/developer/requests', { token });
}

export function approveRequest(token: string, id: string, stage: Stage): Promise<PublishRequest> {
  return call<PublishRequest>(`/developer/requests/${encodeURIComponent(id)}/approve`, { method: 'POST', token, body: JSON.stringify({ stage }) });
}

export function declineRequest(token: string, id: string, reason: string): Promise<PublishRequest> {
  return call<PublishRequest>(`/developer/requests/${encodeURIComponent(id)}/decline`, { method: 'POST', token, body: JSON.stringify({ reason }) });
}

export function takeDownRequest(token: string, id: string, reason: string): Promise<PublishRequest> {
  return call<PublishRequest>(`/developer/requests/${encodeURIComponent(id)}/take-down`, {
    method: 'POST',
    token,
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

// ---- Teams and roles (/team/*): the MVP proposal for roles, permissions and stages.

export type CityRole = 'city-manager' | 'city-user';
export type OrganisationRole = 'support-group-manager' | 'organisation-admin';
export type Role = CityRole | OrganisationRole;
/** The Plan apps a City User is given. Report is always visible to the city's team. */
export type PlanApp = 'ghgi' | 'crva' | 'cap';
export const PLAN_APPS: PlanApp[] = ['ghgi', 'crva', 'cap'];

export interface PersonRef {
  sub: string | null;
  name: string | null;
  email: string | null;
}

export interface NetworkRef {
  id: string;
  name: string;
}

export interface TeamOverview {
  you: {
    sub: string;
    name: string | null;
    email: string | null;
    oefAdmin: boolean;
    roles: { role: Role; scope: { kind: 'city' | 'organisation'; id: string; name: string }; applications: PlanApp[] }[];
  };
  cities: { id: string; name: string; country: string; networks: NetworkRef[]; members: number; invited: number }[];
  organisations: { id: string; name: string; kind: string; members: number }[];
}

export interface TeamMember {
  assignmentId: string;
  person: PersonRef & { lastSeenAt: string | null };
  role: Role;
  applications: PlanApp[];
  since: string;
  addedBy: PersonRef | null;
  you: boolean;
}

export interface TeamInvitation {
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

export interface CityTeam {
  city: { id: string; name: string; country: string; networks: NetworkRef[] };
  standings: ('oef-admin' | 'organisation-admin' | 'support-group-manager' | 'city-manager' | 'city-user')[];
  can: { invite: CityRole[]; changeRole: boolean; setApps: boolean; remove: boolean; manageStageViewers: boolean };
  members: TeamMember[];
  invitations: TeamInvitation[];
  stageViewers: { person: PersonRef; organisation: NetworkRef | null; addedAt: string; addedBy: PersonRef | null }[];
  stageViewerCandidates: Supporter[];
  supporters: Supporter[];
  changes: TeamChange[];
}

export interface OrganisationTeam {
  organisation: { id: string; name: string; kind: string };
  standings: ('oef-admin' | 'organisation-admin' | 'support-group-manager')[];
  can: { invite: OrganisationRole[]; remove: OrganisationRole[]; changeRole: boolean };
  members: TeamMember[];
  invitations: TeamInvitation[];
  cities: { id: string; name: string; country: string }[];
  changes: TeamChange[];
}

export function getTeam(token: string): Promise<TeamOverview> {
  return call<TeamOverview>('/team', { token });
}

export function getCityTeam(token: string, id: string): Promise<CityTeam> {
  return call<CityTeam>(`/team/cities/${encodeURIComponent(id)}`, { token });
}

export function getOrganisationTeam(token: string, id: string): Promise<OrganisationTeam> {
  return call<OrganisationTeam>(`/team/organisations/${encodeURIComponent(id)}`, { token });
}

export function inviteToCity(token: string, cityId: string, input: { email: string; role: CityRole; applications: PlanApp[] }): Promise<TeamInvitation> {
  return call<TeamInvitation>(`/team/cities/${encodeURIComponent(cityId)}/invitations`, { method: 'POST', token, body: JSON.stringify(input) });
}

export function inviteToOrganisation(token: string, organisationId: string, input: { email: string; role: OrganisationRole }): Promise<TeamInvitation> {
  return call<TeamInvitation>(`/team/organisations/${encodeURIComponent(organisationId)}/invitations`, { method: 'POST', token, body: JSON.stringify(input) });
}

export function withdrawInvitation(token: string, id: string): Promise<void> {
  return call<void>(`/team/invitations/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

export function changeAssignment(token: string, id: string, input: { role?: Role; applications?: PlanApp[] }): Promise<TeamMember> {
  return call<TeamMember>(`/team/assignments/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: JSON.stringify(input) });
}

export function removeAssignment(token: string, id: string): Promise<void> {
  return call<void>(`/team/assignments/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

export function addStageViewer(token: string, cityId: string, sub: string): Promise<void> {
  return call<void>(`/team/cities/${encodeURIComponent(cityId)}/stage-viewers`, { method: 'POST', token, body: JSON.stringify({ sub }) });
}

export function removeStageViewer(token: string, cityId: string, sub: string): Promise<void> {
  return call<void>(`/team/cities/${encodeURIComponent(cityId)}/stage-viewers/${encodeURIComponent(sub)}`, { method: 'DELETE', token });
}
