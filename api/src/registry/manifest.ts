import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
import schema from './ds-app.schema.v0.json' with { type: 'json' };

/** Steps of the city's journey, in the home's order. Other: an app that doesn't belong to one step (yet). */
export const STAGES = [
  'Plan',
  'Implement',
  'Monitor',
  'Report',
  'Across the journey',
  'Other',
] as const;
export type Stage = (typeof STAGES)[number];

/**
 * ds-app.json v0, the manifest every Digital Service app serves at
 * /.well-known/ds-app.json. The JSON Schema is the contract
 * (schemas/app-manifest/v0/ds-app.schema.json at the repo root; this folder
 * holds a copy that a test keeps identical). This type follows it.
 */
export interface DsAppManifest {
  $schema?: string;
  manifestVersion: '0';
  id: string;
  name: string;
  tagline: string;
  stage: (typeof STAGES)[number];
  workstream: string;
  ownerSquad: string;
  status: 'live' | 'in-design';
  version: string;
  entryUrl?: string;
  launch: { mode: 'link' | 'embedded' };
  auth: { oidcClientId: string; requiredPermission?: 'view-app' };
  icon?: string;
  healthUrl?: string;
  frontchannelLogoutUrl?: string;
  records?: { snapshotsUrl: string; contract: string };
  [extension: `x-${string}`]: unknown;
}

export const MANIFEST_SCHEMA = schema;
export const WELL_KNOWN_PATH = '/.well-known/ds-app.json';

// ajv-formats is CommonJS: its default export arrives wrapped under ESM.
const addFormats = ((
  addFormatsModule as unknown as { default?: typeof addFormatsModule }
).default ?? addFormatsModule) as unknown as (ajv: Ajv2020) => Ajv2020;

const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
  strictRequired: false,
  useDefaults: true,
});
addFormats(ajv);
const validator = ajv.compile<DsAppManifest>(schema);

export type ManifestValidation =
  { ok: true; manifest: DsAppManifest } | { ok: false; errors: string[] };

/** Validates a manifest against the v0 schema, with readable error lines. */
export function validateManifest(input: unknown): ManifestValidation {
  // Validate a copy: useDefaults fills in defaults, and the caller's object stays as it was.
  const candidate: unknown = structuredClone(input);
  if (validator(candidate)) {
    return { ok: true, manifest: candidate };
  }
  return { ok: false, errors: formatErrors(validator.errors ?? []) };
}

/**
 * The addresses in a manifest that aren't on the origin it was read from. The
 * shell opens entryUrl, loads frontchannelLogoutUrl in a hidden frame when
 * someone signs out, and the records service reads snapshotsUrl: all three
 * must belong to the app that published the manifest.
 */
export function addressesOffOrigin(
  manifest: DsAppManifest,
  origin: string,
): string[] {
  const addresses: [string, string | undefined][] = [
    ['/entryUrl', manifest.entryUrl],
    ['/healthUrl', manifest.healthUrl],
    ['/frontchannelLogoutUrl', manifest.frontchannelLogoutUrl],
    ['/records/snapshotsUrl', manifest.records?.snapshotsUrl],
  ];
  return addresses
    .filter(([, address]) => address && !sameOrigin(address, origin))
    .map(([where]) => `${where}: must be on ${origin}, where the manifest is`);
}

function sameOrigin(address: string, origin: string): boolean {
  try {
    return new URL(address).origin.toLowerCase() === origin.toLowerCase();
  } catch {
    return false;
  }
}

function formatErrors(errors: ErrorObject[]): string[] {
  return errors.map((error) => {
    const where = error.instancePath || '(root)';
    if (error.keyword === 'additionalProperties') {
      return `${where}: unknown field "${String(error.params.additionalProperty)}"`;
    }
    if (error.keyword === 'enum') {
      return `${where}: must be one of ${(error.params.allowedValues as unknown[]).map((v) => JSON.stringify(v)).join(', ')}`;
    }
    return `${where}: ${error.message ?? 'is invalid'}`;
  });
}

export class ManifestFetchError extends Error {}

export interface FetchManifestOptions {
  /** Origins manifests may come from. Empty allows any http(s) origin. */
  allowedOrigins: string[];
  timeoutMs?: number;
  maxBytes?: number;
  fetch?: typeof fetch;
}

/**
 * Fetches a manifest an admin or a developer asked to put on the home. The URL
 * is caller-supplied, so the request is fenced: http(s) only, allowed origins
 * only, no redirects, a timeout and a size limit (server-side request forgery).
 */
export async function fetchManifest(
  manifestUrl: string,
  options: FetchManifestOptions,
): Promise<unknown> {
  let url: URL;
  try {
    url = new URL(manifestUrl);
  } catch {
    throw new ManifestFetchError('The manifest URL is not a valid URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ManifestFetchError(
      'The manifest URL must start with http:// or https://.',
    );
  }
  if (url.username || url.password) {
    throw new ManifestFetchError(
      'The manifest URL must not contain credentials.',
    );
  }
  if (
    options.allowedOrigins.length > 0 &&
    !options.allowedOrigins.includes(url.origin.toLowerCase())
  ) {
    throw new ManifestFetchError(
      `Apps can't be installed from ${url.origin} here. Ask the Digital Service Tech Team to allow that address.`,
    );
  }

  const doFetch = options.fetch ?? fetch;
  let response: Response;
  try {
    response = await doFetch(url, {
      redirect: 'manual',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(options.timeoutMs ?? 5000),
    });
  } catch {
    throw new ManifestFetchError(
      `Could not reach ${url.origin}. Is the app running?`,
    );
  }
  if (response.status !== 200) {
    throw new ManifestFetchError(
      `The app answered ${response.status} for its manifest. Expected 200 at ${WELL_KNOWN_PATH}.`,
    );
  }

  const text = await readText(response, options.maxBytes ?? 64 * 1024, url);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ManifestFetchError('The manifest is not valid JSON.');
  }
}

/** Reads the body, stopping as soon as it is larger than `maxBytes`. */
async function readText(
  response: Response,
  maxBytes: number,
  url: URL,
): Promise<string> {
  if (Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel();
    throw new ManifestFetchError('The manifest is too large.');
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch {
      // The timeout ran out, or the app closed the connection, mid-body.
      throw new ManifestFetchError(
        `Could not read the manifest from ${url.origin}. Is the app running?`,
      );
    }
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new ManifestFetchError('The manifest is too large.');
    }
    chunks.push(chunk.value);
  }
  return Buffer.concat(chunks).toString('utf8');
}
