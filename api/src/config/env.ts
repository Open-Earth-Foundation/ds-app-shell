import { z } from 'zod';

/** Comma-separated list to a trimmed, lower-cased array. */
const list = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  );

const url = z.string().url();

/**
 * Environment of the shell API, validated at startup. A missing required
 * variable stops the app at boot. See api/env.example.
 */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),

  // The identity service (core-identity-service). OIDC_ISSUER is the public
  // address, the `iss` of its tokens. OIDC_INTERNAL_URL, when set, is where this
  // process reaches it (inside Docker, for example); requests to the issuer's
  // origin are sent there instead.
  OIDC_ISSUER: url,
  OIDC_INTERNAL_URL: url.optional(),
  // `aud` of the identity service's access tokens. Its default is its own
  // public origin (OAUTH_AUDIENCE in core-identity-service).
  OIDC_AUDIENCE: z.string().min(1).optional(),
  // The shell's own clients (the `client_id` claim): their tokens may change
  // things, other clients' tokens may only read GET /me. Empty treats every
  // client as the shell, development only: refused in production.
  OIDC_ALLOWED_CLIENTS: list,

  // OEF admins until the oef-admin role exists (CC-1428): emails or @domains.
  SHELL_ADMIN_EMAILS: list,

  // Where manifests may be fetched from when an admin installs an app or a
  // developer publishes one: origins such as http://localhost:3103. Empty means
  // any http(s) URL, development only: refused in production.
  APP_MANIFEST_ALLOWED_ORIGINS: list,

  // Address written into the seeded registry for the Dummy app (examples/dummy-app).
  DUMMY_APP_URL: url.default('http://localhost:3101'),

  // DEV ONLY. Accepts `Authorization: Bearer dev-fake-user` as a fixed user,
  // for running the shell without the identity service. Refused in production.
  DS_DEV_FAKE_LOGIN: z.stringbool().default(false),
  DS_DEV_FAKE_EMAIL: z.string().email().default('dev.user@example.org'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const env = envSchema.parse(config);
  if (env.NODE_ENV === 'production') {
    if (env.DS_DEV_FAKE_LOGIN)
      throw new Error('DS_DEV_FAKE_LOGIN must not be set in production.');
    // Otherwise a registered app's token could do what the shell does.
    if (env.OIDC_ALLOWED_CLIENTS.length === 0)
      throw new Error(
        "OIDC_ALLOWED_CLIENTS must list the shell's clients in production.",
      );
    // Any signed-in developer can make this API fetch a manifest address.
    if (env.APP_MANIFEST_ALLOWED_ORIGINS.length === 0)
      throw new Error(
        'APP_MANIFEST_ALLOWED_ORIGINS must list the origins manifests may come from in production.',
      );
  }
  return env;
}
