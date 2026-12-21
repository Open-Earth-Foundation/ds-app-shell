import { readFileSync } from 'node:fs';
import { seedApps } from '../db/seed-apps.ts';
import {
  addressesOffOrigin,
  type DsAppManifest,
  fetchManifest,
  ManifestFetchError,
  MANIFEST_SCHEMA,
  validateManifest,
} from './manifest.ts';

const valid = () => ({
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
  launch: { mode: 'link' },
  auth: { oidcClientId: 'dummy-app' },
});

describe('validateManifest (ds-app.json v0)', () => {
  it('accepts a complete manifest and fills in the default permission', () => {
    const result = validateManifest(valid());
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.manifest.auth.requiredPermission).toBe('view-app');
  });

  it('accepts every seeded manifest', () => {
    for (const seed of seedApps({ dummy: 'http://localhost:3101' })) {
      const result = validateManifest(seed.manifest);
      expect(result, seed.manifest.id).toMatchObject({ ok: true });
    }
  });

  it('accepts the Other step and a records endpoint with its contract', () => {
    const result = validateManifest({
      ...valid(),
      stage: 'Other',
      records: {
        snapshotsUrl: 'http://localhost:3101/api/records/snapshots',
        contract: 'dummy-to-warehouse',
      },
    });
    expect(result).toMatchObject({ ok: true });
  });

  it('refuses records without a contract, or with a bad address', () => {
    const noContract = validateManifest({
      ...valid(),
      records: { snapshotsUrl: 'http://localhost:3101/api/records/snapshots' },
    });
    expect(noContract.ok).toBe(false);
    const badUrl = validateManifest({
      ...valid(),
      records: { snapshotsUrl: 'ftp://x', contract: 'dummy-to-warehouse' },
    });
    expect(badUrl.ok).toBe(false);
  });

  it('accepts an in-design app without an address', () => {
    const { entryUrl: _entryUrl, ...manifest } = valid();
    expect(validateManifest({ ...manifest, status: 'in-design' }).ok).toBe(
      true,
    );
  });

  it('refuses a live app without an address', () => {
    const { entryUrl: _entryUrl, ...manifest } = valid();
    const result = validateManifest(manifest);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(' ')).toMatch(/entryUrl/);
  });

  it.each([
    ['a missing name', (m: Record<string, unknown>) => delete m.name],
    ['an unknown stage', (m: Record<string, unknown>) => (m.stage = 'Build')],
    ['an id with capitals', (m: Record<string, unknown>) => (m.id = 'Example')],
    ['an unknown status', (m: Record<string, unknown>) => (m.status = 'beta')],
    [
      'a version that is not semver',
      (m: Record<string, unknown>) => (m.version = 'v1'),
    ],
    ['an unknown field', (m: Record<string, unknown>) => (m.colour = 'green')],
    [
      'another manifest version',
      (m: Record<string, unknown>) => (m.manifestVersion = '1'),
    ],
    [
      'a javascript: address',
      (m: Record<string, unknown>) => (m.entryUrl = 'javascript:alert(1)'),
    ],
    [
      'an embedded launch with a bad mode',
      (m: Record<string, unknown>) => (m.launch = { mode: 'iframe' }),
    ],
  ])('refuses %s', (_label, change) => {
    const manifest = valid() as Record<string, unknown>;
    change(manifest);
    expect(validateManifest(manifest).ok).toBe(false);
  });

  it('allows x- extension fields', () => {
    expect(validateManifest({ ...valid(), 'x-team-channel': '#ghgi' }).ok).toBe(
      true,
    );
  });

  it('gives readable errors', () => {
    const result = validateManifest({ ...valid(), stage: 'Build' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toMatch(/stage/);
  });
});

describe('addressesOffOrigin', () => {
  const manifest = (fields: Partial<DsAppManifest>) =>
    ({ ...valid(), ...fields }) as DsAppManifest;

  it('accepts addresses on the origin the manifest came from', () => {
    expect(
      addressesOffOrigin(
        manifest({
          healthUrl: 'http://localhost:3103/api/health',
          frontchannelLogoutUrl:
            'http://LOCALHOST:3103/auth/frontchannel-logout',
          records: {
            snapshotsUrl: 'http://localhost:3103/api/records/snapshots',
            contract: 'example',
          },
        }),
        'http://localhost:3103',
      ),
    ).toEqual([]);
  });

  it('names every address that points elsewhere', () => {
    expect(
      addressesOffOrigin(
        manifest({
          entryUrl: 'https://example.org/',
          frontchannelLogoutUrl: 'http://localhost:3000/admin/apps',
          records: {
            snapshotsUrl: 'http://169.254.169.254/latest',
            contract: 'example',
          },
        }),
        'http://localhost:3103',
      ),
    ).toEqual([
      '/entryUrl: must be on http://localhost:3103, where the manifest is',
      '/frontchannelLogoutUrl: must be on http://localhost:3103, where the manifest is',
      '/records/snapshotsUrl: must be on http://localhost:3103, where the manifest is',
    ]);
  });
});

describe('the schema the API uses', () => {
  it('is the same as schemas/app-manifest/v0 (run npm run schema:sync)', () => {
    const published = JSON.parse(
      readFileSync(
        new URL(
          '../../../schemas/app-manifest/v0/ds-app.schema.json',
          import.meta.url,
        ),
        'utf8',
      ),
    ) as unknown;
    expect(MANIFEST_SCHEMA).toEqual(published);
  });
});

describe('fetchManifest', () => {
  const allowedOrigins = ['http://localhost:3103'];
  const respond = (body: string, status = 200) =>
    vi.fn(async () => new Response(body, { status }));

  it('reads the manifest', async () => {
    const fetch = respond(JSON.stringify(valid()));
    await expect(
      fetchManifest('http://localhost:3103/.well-known/ds-app.json', {
        allowedOrigins,
        fetch,
      }),
    ).resolves.toMatchObject({ id: 'example' });
    expect(fetch).toHaveBeenCalledWith(
      expect.any(URL),
      expect.objectContaining({ redirect: 'manual' }),
    );
  });

  it.each([
    [
      'an address outside the allowed origins',
      'http://evil.test/.well-known/ds-app.json',
      /can't be installed from/,
    ],
    ['a file: address', 'file:///etc/passwd', /http:\/\/ or https:\/\//],
    [
      'credentials in the address',
      'http://user:pass@localhost:3103/',
      /credentials/,
    ],
    ['something that is not an address', 'not a url', /not a valid URL/],
  ])('refuses %s without calling it', async (_label, url, message) => {
    const fetch = respond('{}');
    await expect(fetchManifest(url, { allowedOrigins, fetch })).rejects.toThrow(
      message,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses a redirect', async () => {
    await expect(
      fetchManifest('http://localhost:3103/x', {
        allowedOrigins,
        fetch: respond('', 302),
      }),
    ).rejects.toBeInstanceOf(ManifestFetchError);
  });

  it('refuses a manifest that is too large', async () => {
    const fetch = respond(
      JSON.stringify({ ...valid(), tagline: 'x'.repeat(70_000) }),
    );
    await expect(
      fetchManifest('http://localhost:3103/', { allowedOrigins, fetch }),
    ).rejects.toThrow(/too large/);
  });

  it('refuses a manifest that says it is too large, without reading it', async () => {
    const fetch = vi.fn(
      async () =>
        new Response('{}', { headers: { 'content-length': '1000000' } }),
    );
    await expect(
      fetchManifest('http://localhost:3103/', { allowedOrigins, fetch }),
    ).rejects.toThrow(/too large/);
  });

  it('counts the size in bytes, not characters', async () => {
    const fetch = respond(
      JSON.stringify({ ...valid(), tagline: 'é'.repeat(40) }),
    );
    await expect(
      fetchManifest('http://localhost:3103/', {
        allowedOrigins,
        fetch,
        // 322 characters, 362 bytes.
        maxBytes: 340,
      }),
    ).rejects.toThrow(/too large/);
  });

  it('says so when the app stops answering mid-body', async () => {
    const fetch = vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start: (controller) => controller.error(new Error('reset')),
          }),
        ),
    );
    await expect(
      fetchManifest('http://localhost:3103/', { allowedOrigins, fetch }),
    ).rejects.toThrow(/Could not read the manifest/);
  });

  it('refuses a body that is not JSON', async () => {
    await expect(
      fetchManifest('http://localhost:3103/', {
        allowedOrigins,
        fetch: respond('<html>'),
      }),
    ).rejects.toThrow(/not valid JSON/);
  });

  it('says so when the app is down', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(
      fetchManifest('http://localhost:3103/', { allowedOrigins, fetch }),
    ).rejects.toThrow(/Is the app running/);
  });
});
