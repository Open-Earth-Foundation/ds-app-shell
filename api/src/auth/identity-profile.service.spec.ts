import type { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import type { Env } from '../config/env.ts';
import { IdentityProfileService } from './identity-profile.service.ts';

const service = (nodeEnv: Env['NODE_ENV']) => {
  const values: Partial<Env> = {
    NODE_ENV: nodeEnv,
    OIDC_ISSUER: 'http://localhost:4000',
    SHELL_ADMIN_EMAILS: [],
  };
  const config = {
    get: (key: keyof Env) => values[key],
  } as unknown as ConfigService<Env, true>;
  return new IdentityProfileService(config);
};

const elena = { sub: 'sub-elena', email: 'elena@example.org', name: 'Elena' };

describe('IdentityProfileService.emailTrusted', () => {
  it('trusts an email the identity service says is verified', () => {
    expect(
      service('production').emailTrusted({ ...elena, emailVerified: true }),
    ).toBe(true);
  });

  it('never trusts an email the identity service says is not verified', () => {
    expect(
      service('development').emailTrusted({ ...elena, emailVerified: false }),
    ).toBe(false);
  });

  it('trusts an email the identity service says nothing about only outside production', () => {
    expect(service('development').emailTrusted(elena)).toBe(true);
    expect(service('test').emailTrusted(elena)).toBe(true);
    expect(service('production').emailTrusted(elena)).toBe(false);
  });

  it('has nothing to trust without an email', () => {
    expect(service('development').emailTrusted({ ...elena, email: null })).toBe(
      false,
    );
  });
});
