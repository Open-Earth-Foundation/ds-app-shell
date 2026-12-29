import { z } from 'zod';
import type { PublishRequestRow } from '../db/schema.ts';
import {
  type DsAppManifest,
  STAGES,
  type Stage,
} from '../registry/manifest.ts';
import type {
  IdentityClient,
  IdentityDeveloper,
} from './identity-developer.client.ts';

/** A client id as the identity service makes them (or a seeded one such as ds-shell). */
export const clientIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{2,64}$/, 'Not a client ID');

export const requestIdSchema = z.string().uuid('Not a request id');

const redirectUri = z
  .string()
  .trim()
  .url(
    'Each return address must be a full address, such as https://app.example.org/auth/callback.',
  )
  .max(2048)
  .refine((uri) => !uri.includes('#'), 'A return address can’t contain #.');

const logoUri = z
  .string()
  .trim()
  .url('The logo address must be a full address.')
  .max(2048);

/** POST /developer/apps: register an app's sign-in. */
export const registerAppSchema = z.strictObject({
  name: z.string().trim().min(1, 'Enter the app’s name.').max(64),
  description: z.string().trim().max(2000).optional(),
  logoUri: logoUri.optional(),
  redirectUris: z
    .array(redirectUri)
    .min(1, 'Enter at least one return address.')
    .max(20),
});
export type RegisterApp = z.infer<typeof registerAppSchema>;

/** PATCH /developer/apps/:clientId. A field left out stays as it is. */
export const changeAppSchema = z.strictObject({
  name: z.string().trim().min(1, 'Enter the app’s name.').max(64).optional(),
  description: z.string().trim().max(2000).optional(),
  logoUri: logoUri.nullable().optional(),
  redirectUris: z.array(redirectUri).min(1).max(20).optional(),
});
export type ChangeApp = z.infer<typeof changeAppSchema>;

/** POST /developer/apps/:clientId/publish: ask the Tech Team to put the app on the home. */
export const publishAppSchema = z.strictObject({
  /** The app's address; its manifest is at /.well-known/ds-app.json. */
  appUrl: z
    .string()
    .trim()
    .url('Enter the app’s full address, such as http://localhost:3103.')
    .max(2048),
  stage: z.enum(STAGES),
  /** Who is behind the app and what it does for cities: the Tech Team reviews both. */
  organization: z
    .string()
    .trim()
    .min(1, 'Tell the Tech Team who is behind the app.')
    .max(200),
  purpose: z
    .string()
    .trim()
    .min(1, 'Tell the Tech Team what the app does for cities.')
    .max(2000),
});
export type PublishApp = z.infer<typeof publishAppSchema>;

export const approveRequestSchema = z.strictObject({
  stage: z.enum(STAGES).optional(),
});
export type ApproveRequest = z.infer<typeof approveRequestSchema>;

export const declineRequestSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(1, 'Say why, so the developer knows what to change.')
    .max(2000),
});
export type DeclineRequest = z.infer<typeof declineRequestSchema>;

export const takeDownSchema = z.strictObject({
  reason: z.string().trim().max(2000).optional(),
});
export type TakeDown = z.infer<typeof takeDownSchema>;

export const REQUEST_STATUSES = [
  'waiting',
  'published',
  'declined',
  'taken-down',
  'withdrawn',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** A request to put an app on the home, as both the developer and the Tech Team see it. */
export interface PublishRequestResponse {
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
  reason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export function toRequestResponse(
  row: PublishRequestRow,
): PublishRequestResponse {
  const manifest = row.manifest as Partial<DsAppManifest> | null;
  return {
    id: row.id,
    clientId: row.clientId,
    appId: row.appId,
    appName: row.appName,
    tagline: manifest?.tagline ?? null,
    icon: manifest?.icon ?? null,
    stage: row.stage as Stage,
    appUrl: row.appUrl,
    manifestUrl: row.manifestUrl,
    developer: {
      sub: row.developerSub,
      email: row.developerEmail,
      name: row.developerName,
    },
    organization: row.organization,
    purpose: row.purpose,
    status: row.status as RequestStatus,
    reason: row.reason,
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** One of the developer's apps: its sign-in, and where it is on the way to the home. */
export interface DeveloperApp {
  client: IdentityClient;
  /** The latest request for this app, if any. */
  request: PublishRequestResponse | null;
  /** The registry id when the app is on the home. */
  onHome: { id: string; stage: Stage; status: 'live' | 'in-design' } | null;
}

export interface DeveloperOverview {
  developer: Pick<IdentityDeveloper, 'sub' | 'email' | 'name'>;
  apps: DeveloperApp[];
}

/** What the Tech Team reviews in Manage apps. */
export interface ReviewQueue {
  waiting: PublishRequestResponse[];
  /** On the home through a developer, newest first. */
  published: PublishRequestResponse[];
  /** Declined or taken down lately, newest first. */
  closed: PublishRequestResponse[];
}
