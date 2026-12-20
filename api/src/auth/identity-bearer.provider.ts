import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationRegistry, JwksClient, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { identityEndpoints, identityFetch } from './identity-fetch.js';
import type { ShellUser } from './shell-user.js';

/**
 * Accepts access tokens from the identity service (core-identity-service):
 * RS256, signed with a key from its JWKS, `iss` = OIDC_ISSUER, `aud` = its
 * audience, `typ` = at+jwt (RFC 9068). The shell UI calls this API with the
 * signed-in user's token; nothing here issues tokens.
 */
@Injectable()
export class IdentityBearerProvider extends JwtBearerProvider<ShellUser> {
  private readonly allowedClients: string[];

  constructor(config: ConfigService<Env, true>, registry: AuthenticationRegistry) {
    const issuer = config.get('OIDC_ISSUER', { infer: true }).replace(/\/+$/, '');
    const internalUrl = config.get('OIDC_INTERNAL_URL', { infer: true });
    super({
      jwks: new JwksClient(identityEndpoints(issuer).jwks, { fetch: identityFetch(issuer, internalUrl) }),
      issuer,
      audience: config.get('OIDC_AUDIENCE', { infer: true }) ?? new URL(issuer).origin,
      algorithms: ['RS256'],
      type: 'at+jwt',
      clockTolerance: '30s',
      realm: 'ds-shell-api',
    });
    this.allowedClients = config.get('OIDC_ALLOWED_CLIENTS', { infer: true });
    registry.registerProvider(this, { order: 10 });
  }

  protected validate(claims: JwtClaims): ShellUser | null {
    const sub = typeof claims.sub === 'string' ? claims.sub : null;
    const clientId = typeof claims.client_id === 'string' ? claims.client_id : null;
    if (!sub) return null;
    if (this.allowedClients.length > 0 && (!clientId || !this.allowedClients.includes(clientId.toLowerCase()))) {
      return null;
    }
    return { sub, clientId };
  }
}
