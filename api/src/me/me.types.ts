import { z } from 'zod';

/** How long a "view as" lasts before it ends by itself. */
export const VIEW_AS_MINUTES = 30;

export const startViewAsSchema = z.strictObject({
  sub: z.string().trim().min(1).max(64),
});
export type StartViewAs = z.infer<typeof startViewAsSchema>;

/** Someone who has used Digital Service, as GET /people lists them. */
export interface PersonResponse {
  sub: string;
  email: string | null;
  name: string | null;
  /** OEF admin (email allowlist until the oef-admin role, CC-1428). */
  isAdmin: boolean;
  lastSeenAt: string;
}

/** The person an OEF admin is viewing Digital Service as. */
export interface ViewingAs {
  sub: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  startedAt: string;
  endsAt: string;
}

export interface MeResponse {
  sub: string;
  email: string | null;
  name: string | null;
  /** OEF admin (email allowlist until the oef-admin role, CC-1428). */
  isAdmin: boolean;
  /** True when signed in as the DEV-ONLY fixed user. */
  devFake: boolean;
  /**
   * Set while this OEF admin views Digital Service as someone else. Pages then
   * show that person, read only. Null otherwise.
   */
  viewingAs: ViewingAs | null;
}
