import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.ts';
import { identityFetch } from '../auth/identity-fetch.ts';

/** An app's sign-in (OAuth client), as the identity service's developer API returns it. */
export interface IdentityClient {
  clientId: string;
  redirectUris: string[];
  firstParty: boolean;
  confidential: boolean;
  name: Record<string, string>;
  description: Record<string, string>;
  logoUri: string | null;
  created: string;
  ownerUserId: string | null;
  ownerEmail: string | null;
  /** In testing, only the developer who registered it can sign in. */
  testing: boolean;
  /** When its developer asked an admin to let everyone sign in, if they did. */
  publishRequestedAt: string | null;
}

export interface IdentityDeveloper {
  sub: string;
  email: string | null;
  name: string | null;
  /** An OpenEarth Identity admin, who reviews apps instead of asking. */
  isAdmin: boolean;
}

/** What a developer sends to register an app, or to change one. */
export interface IdentityClientInput {
  name?: { en: string };
  description?: { en: string };
  logoUri?: string | null;
  redirectUris?: string[];
}

/**
 * The identity service's developer API (/api/developer/*, core-identity-service
 * branch pablo/ds-sign-in). Every call carries the person's own access token,
 * from the shell's client: the identity service decides what they may do, so
 * this API holds no key of its own for it.
 */
@Injectable()
export class IdentityDeveloperClient {
  private readonly logger = new Logger(IdentityDeveloperClient.name);
  private readonly base: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: ConfigService<Env, true>) {
    const issuer = config
      .get('OIDC_ISSUER', { infer: true })
      .replace(/\/+$/, '');
    this.base = `${issuer}/api/developer`;
    this.fetchFn = identityFetch(
      issuer,
      config.get('OIDC_INTERNAL_URL', { infer: true }),
    );
  }

  me(authorization: string | undefined): Promise<IdentityDeveloper> {
    return this.call('GET', '/me/', authorization);
  }

  listClients(authorization: string | undefined): Promise<IdentityClient[]> {
    return this.call('GET', '/clients/', authorization);
  }

  getClient(
    authorization: string | undefined,
    clientId: string,
  ): Promise<IdentityClient> {
    return this.call('GET', `/clients/${enc(clientId)}/`, authorization);
  }

  createClient(
    authorization: string | undefined,
    input: IdentityClientInput,
  ): Promise<IdentityClient & { secret: string }> {
    return this.call('POST', '/clients/', authorization, input);
  }

  updateClient(
    authorization: string | undefined,
    clientId: string,
    input: IdentityClientInput,
  ): Promise<IdentityClient> {
    return this.call(
      'PATCH',
      `/clients/${enc(clientId)}/`,
      authorization,
      input,
    );
  }

  deleteClient(
    authorization: string | undefined,
    clientId: string,
  ): Promise<void> {
    return this.call('DELETE', `/clients/${enc(clientId)}/`, authorization);
  }

  newSecret(
    authorization: string | undefined,
    clientId: string,
  ): Promise<{ clientId: string; secret: string }> {
    return this.call(
      'POST',
      `/clients/${enc(clientId)}/secret/`,
      authorization,
    );
  }

  /**
   * Everyone may sign in: the app's review, by an admin. OpenEarth Identity
   * records who decided. An app that is already open stays as it is.
   */
  publish(
    authorization: string | undefined,
    clientId: string,
  ): Promise<IdentityClient> {
    return this.call(
      'POST',
      `/clients/${enc(clientId)}/publish/`,
      authorization,
    );
  }

  /** Back to testing: only its developer may sign in. Recorded, with why. */
  unpublish(
    authorization: string | undefined,
    clientId: string,
    reason?: string | null,
  ): Promise<IdentityClient> {
    return this.call(
      'POST',
      `/clients/${enc(clientId)}/unpublish/`,
      authorization,
      reason ? { reason } : undefined,
    );
  }

  /** Its developer asks an admin to let everyone sign in. */
  requestPublish(
    authorization: string | undefined,
    clientId: string,
  ): Promise<IdentityClient> {
    return this.call(
      'POST',
      `/clients/${enc(clientId)}/publish-request/`,
      authorization,
    );
  }

  /** Its developer takes their request back. */
  withdrawRequest(
    authorization: string | undefined,
    clientId: string,
  ): Promise<IdentityClient> {
    return this.call(
      'DELETE',
      `/clients/${enc(clientId)}/publish-request/`,
      authorization,
    );
  }

  /** An admin declines the developer's request; the developer sees why. */
  declineRequest(
    authorization: string | undefined,
    clientId: string,
    reason: string,
  ): Promise<IdentityClient> {
    return this.call(
      'DELETE',
      `/clients/${enc(clientId)}/publish-request/`,
      authorization,
      { reason },
    );
  }

  private async call<T>(
    method: string,
    path: string,
    authorization: string | undefined,
    body?: unknown,
  ): Promise<T> {
    if (!authorization?.startsWith('Bearer '))
      throw new UnauthorizedException();
    let response: Response;
    try {
      response = await this.fetchFn(`${this.base}${path}`, {
        method,
        headers: {
          authorization,
          accept: 'application/json',
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      this.logger.warn(`${method} ${path}: OpenEarth Identity unreachable`, {
        error: String(error),
      });
      throw new ServiceUnavailableException(
        'OpenEarth Identity did not answer.',
      );
    }
    if (response.status === 204) return undefined as T;
    const payload = (await response.json().catch(() => null)) as {
      data?: T;
      error?: { message?: string; issues?: { message?: string }[] };
      message?: string;
    } | null;
    if (!response.ok) {
      // No JSON at all: the route isn't there (an identity service without
      // the developer API), or the service failed.
      if (response.status >= 500 || !payload) {
        this.logger.warn(
          `${method} ${path}: OpenEarth Identity answered ${response.status}`,
          { error: payload?.error?.message ?? null },
        );
        throw new ServiceUnavailableException(
          'OpenEarth Identity did not answer.',
        );
      }
      const message =
        payload?.error?.message ??
        payload?.message ??
        `OpenEarth Identity answered ${response.status}.`;
      const issues = (payload?.error?.issues ?? [])
        .map((issue) => issue.message)
        .filter((text): text is string => Boolean(text));
      throw new HttpException(
        issues.length > 0 ? { message, errors: issues } : { message },
        response.status,
      );
    }
    if (payload?.data === undefined) {
      this.logger.warn(
        `${method} ${path}: OpenEarth Identity answered ${response.status} without data`,
      );
      throw new ServiceUnavailableException(
        'OpenEarth Identity gave an answer this API does not understand.',
      );
    }
    return payload.data;
  }
}

function enc(value: string): string {
  return encodeURIComponent(value);
}
