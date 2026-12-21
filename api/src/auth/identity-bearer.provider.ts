import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationRegistry,
  JwksClient,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import type { Env } from '../config/env.ts';
import { identityEndpoints, identityFetch } from './identity-fetch.ts';
import { RegisteredClients } from './registered-clients.service.ts';
import type { ShellUser } from './shell-user.ts';

/**
 * Accepts access tokens from the identity service (core-identity-service):
 * RS256, signed with a key from its JWKS, `iss` = OIDC_ISSUER, `aud` = its
 * audience, `typ` = at+jwt (RFC 9068). The shell UI calls this API with the
 * signed-in user's token; nothing here issues tokens.
 *
 * Tokens of the shell's own clients (OIDC_ALLOWED_CLIENTS) may do anything the
 * user may. Tokens of a registered app's client are accepted too, marked
 * `shellClient: false`: AdminGuard refuses them, so apps can only read.
 */
@Injectable()
export class IdentityBearerProvider extends JwtBearerProvider<ShellUser> {
  private readonly allowedClients: string[];

  constructor(
    config: ConfigService<Env, true>,
    registry: AuthenticationRegistry,
    private readonly registeredClients: RegisteredClients,
  ) {
    const issuer = config
      .get('OIDC_ISSUER', { infer: true })
      .replace(/\/+$/, '');
    const internalUrl = config.get('OIDC_INTERNAL_URL', { infer: true });
    super({
      jwks: new JwksClient(identityEndpoints(issuer).jwks, {
        fetch: identityFetch(issuer, internalUrl),
      }),
      issuer,
      audience:
        config.get('OIDC_AUDIENCE', { infer: true }) ?? new URL(issuer).origin,
      algorithms: ['RS256'],
      type: 'at+jwt',
      clockTolerance: '30s',
      realm: 'ds-shell-api',
    });
    this.allowedClients = config.get('OIDC_ALLOWED_CLIENTS', { infer: true });
    registry.registerProvider(this, { order: 10 });
  }

  protected async validate(claims: JwtClaims): Promise<ShellUser | null> {
    const sub = typeof claims.sub === 'string' ? claims.sub : null;
    const clientId =
      typeof claims.client_id === 'string'
        ? claims.client_id.toLowerCase()
        : null;
    if (!sub) return null;
    if (this.allowedClients.length === 0)
      return { sub, clientId, shellClient: true };
    if (clientId && this.allowedClients.includes(clientId))
      return { sub, clientId, shellClient: true };
    if (clientId && (await this.registeredClients.has(clientId)))
      return { sub, clientId, shellClient: false };
    return null;
  }
}
