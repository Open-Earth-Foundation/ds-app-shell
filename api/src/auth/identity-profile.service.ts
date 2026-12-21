import { createHash } from 'node:crypto';
import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.ts';
import { identityEndpoints, identityFetch } from './identity-fetch.ts';
import type { ShellUser } from './shell-user.ts';

export interface IdentityProfile {
  sub: string;
  email: string | null;
  name: string | null;
}

const CACHE_MS = 60_000;

/**
 * Name and email of the caller, from the identity service's userinfo endpoint
 * (access tokens carry neither). Cached for a minute per token.
 */
@Injectable()
export class IdentityProfileService {
  private readonly cache = new Map<
    string,
    { profile: IdentityProfile; until: number }
  >();
  private readonly userinfoUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly config: ConfigService<Env, true>) {
    const issuer = config.get('OIDC_ISSUER', { infer: true });
    this.userinfoUrl = identityEndpoints(issuer).userinfo;
    this.fetchFn = identityFetch(
      issuer,
      config.get('OIDC_INTERNAL_URL', { infer: true }),
    );
  }

  async profile(
    user: ShellUser,
    authorization: string | undefined,
  ): Promise<IdentityProfile> {
    if (user.devFake) {
      return {
        sub: user.sub,
        email: this.config.get('DS_DEV_FAKE_EMAIL', { infer: true }),
        name: 'Dev User (DEV ONLY)',
      };
    }
    if (!authorization?.startsWith('Bearer '))
      throw new UnauthorizedException();

    const key = createHash('sha256').update(authorization).digest('hex');
    const cached = this.cache.get(key);
    if (cached && cached.until > Date.now()) return cached.profile;

    let response: Response;
    try {
      response = await this.fetchFn(this.userinfoUrl, {
        headers: { authorization },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'The identity service did not answer.',
      );
    }
    if (response.status === 401) throw new UnauthorizedException();
    const body = response.ok
      ? ((await response.json().catch(() => null)) as {
          sub?: string;
          email?: string;
          name?: string;
        } | null)
      : null;
    if (!body)
      throw new ServiceUnavailableException(
        'The identity service did not answer.',
      );
    if (body.sub !== user.sub) throw new UnauthorizedException();
    const profile = {
      sub: user.sub,
      email: body.email ?? null,
      name: body.name ?? null,
    };

    this.cache.set(key, { profile, until: Date.now() + CACHE_MS });
    if (this.cache.size > 1000)
      this.cache.delete(this.cache.keys().next().value!);
    return profile;
  }

  /**
   * OEF admin until the oef-admin role exists (CC-1428): the email is in
   * SHELL_ADMIN_EMAILS, as an address or an @domain suffix.
   *
   * Caveat: the identity service does not report email_verified yet, so this
   * trusts the email claim. Fine on a laptop; replace it with the role before
   * any shared environment.
   */
  isAdmin(profile: IdentityProfile): boolean {
    const email = profile.email?.toLowerCase();
    if (!email) return false;
    return this.config
      .get('SHELL_ADMIN_EMAILS', { infer: true })
      .some((entry) =>
        entry.startsWith('@') ? email.endsWith(entry) : email === entry,
      );
  }
}
