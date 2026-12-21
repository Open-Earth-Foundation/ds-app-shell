import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.ts';

const required = {
  DATABASE_URL: 'postgres://ds_shell:ds_shell@localhost:5433/ds_shell',
  OIDC_ISSUER: 'http://localhost:4000',
};

describe('validateEnv', () => {
  it('fills in the defaults, and reads lists lower-cased', () => {
    expect(
      validateEnv({ ...required, SHELL_ADMIN_EMAILS: ' Admin@Example.org, ' }),
    ).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      SHELL_ADMIN_EMAILS: ['admin@example.org'],
      APP_MANIFEST_ALLOWED_ORIGINS: [],
      DS_DEV_FAKE_LOGIN: false,
    });
  });

  it('stops at boot without a required variable', () => {
    expect(() => validateEnv({ OIDC_ISSUER: required.OIDC_ISSUER })).toThrow(
      /DATABASE_URL/,
    );
  });

  describe('in production', () => {
    const production = {
      ...required,
      NODE_ENV: 'production',
      APP_MANIFEST_ALLOWED_ORIGINS: 'https://apps.example.org',
      OIDC_ALLOWED_CLIENTS: 'ds-shell',
    };

    it('starts with allowed manifest origins and no fake login', () => {
      expect(validateEnv(production).APP_MANIFEST_ALLOWED_ORIGINS).toEqual([
        'https://apps.example.org',
      ]);
    });

    it('refuses the DEV-ONLY fake login', () => {
      expect(() =>
        validateEnv({ ...production, DS_DEV_FAKE_LOGIN: 'true' }),
      ).toThrow(/DS_DEV_FAKE_LOGIN/);
    });

    it("refuses to treat every client's token as the shell", () => {
      expect(() =>
        validateEnv({ ...production, OIDC_ALLOWED_CLIENTS: '' }),
      ).toThrow(/OIDC_ALLOWED_CLIENTS/);
    });

    it('refuses to fetch manifests from anywhere', () => {
      expect(() =>
        validateEnv({ ...production, APP_MANIFEST_ALLOWED_ORIGINS: '' }),
      ).toThrow(/APP_MANIFEST_ALLOWED_ORIGINS/);
    });
  });
});
