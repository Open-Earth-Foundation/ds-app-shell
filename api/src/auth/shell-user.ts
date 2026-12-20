/**
 * The caller, as the shell API knows it from an identity access token.
 * Deliberately small: no roles. Roles and permissions come from the shell's
 * own data later (CC-1428), never from token claims.
 */
export interface ShellUser {
  /** Identity user id (OIDC `sub`), the same UUID across DS apps. */
  sub: string;
  /** The OAuth client the token was issued to. */
  clientId: string | null;
  /**
   * True when that client is the shell itself (OIDC_ALLOWED_CLIENTS). False for
   * a registered app's client: apps may read GET /me, never change anything.
   */
  shellClient: boolean;
  /** True for the DEV-ONLY fixed user (DS_DEV_FAKE_LOGIN). */
  devFake?: boolean;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: ShellUser;
  }
}

export const DEV_FAKE_TOKEN = 'dev-fake-user';
export const DEV_FAKE_SUB = '00000000-0000-4000-8000-000000000001';
