import {
  HttpException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env.js';
import { IdentityDeveloperClient } from './identity-developer.client.js';

const AUTH = 'Bearer developer-token';

describe('IdentityDeveloperClient', () => {
  const fetchFn = vi.fn<typeof fetch>();
  let client: IdentityDeveloperClient;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
    vi.stubGlobal('fetch', fetchFn);
    const config = {
      get: (key: keyof Env) =>
        ({ OIDC_ISSUER: 'http://localhost:4000/' })[key as string],
    } as unknown as ConfigService<Env, true>;
    client = new IdentityDeveloperClient(config);
  });

  afterEach(() => {
    fetchFn.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const answer = (status: number, body?: unknown) =>
    fetchFn.mockResolvedValue(
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
      }),
    );

  it('calls the developer API with the caller’s own token, and answers its data', async () => {
    answer(200, { data: { clientId: 'client-1' } });
    await expect(client.getClient(AUTH, 'client-1')).resolves.toEqual({
      clientId: 'client-1',
    });
    expect(fetchFn).toHaveBeenCalledWith(
      'http://localhost:4000/api/developer/clients/client-1/',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ authorization: AUTH }) as unknown,
      }),
    );
  });

  it('refuses without a bearer token, before calling', async () => {
    await expect(client.me(undefined)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('answers nothing for a 204', async () => {
    answer(204);
    await expect(client.deleteClient(AUTH, 'client-1')).resolves.toBe(
      undefined,
    );
  });

  it('passes on a refusal with its status, message and issues', async () => {
    answer(422, {
      error: {
        message: 'Validation error',
        issues: [{ message: 'Too many redirect URIs' }],
      },
    });
    const error = await client
      .createClient(AUTH, { redirectUris: [] })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(422);
    expect((error as HttpException).getResponse()).toEqual({
      message: 'Validation error',
      errors: ['Too many redirect URIs'],
    });
  });

  it.each([
    ['fails', () => answer(500, { error: { message: 'Internal' } })],
    ['answers a 404 without JSON', () => answer(404)],
    ['answers 200 without data', () => answer(200, { ok: true })],
    [
      'can’t be reached',
      () => fetchFn.mockRejectedValue(new TypeError('fetch failed')),
    ],
  ])('answers 503 when OpenEarth Identity %s', async (_label, arrange) => {
    arrange();
    await expect(client.listClients(AUTH)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
