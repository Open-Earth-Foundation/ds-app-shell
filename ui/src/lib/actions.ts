// What the shell's server actions share: the signed-in person's token, how a
// failed call reads in a form, and how an address someone typed is checked.

import { ApiError } from './api';
import { ds } from './ds';

/** A form's answer, for useActionState. `ok` is null until the form is sent. */
export interface ActionState {
  ok: boolean | null;
  message: string;
  /** One line per problem, such as each reason a manifest is refused. */
  details?: string[];
}

const SESSION_ENDED = 'Your session has ended. Sign in again.';

/** The signed-in person's access token. Throws a 401 ApiError when the session has ended. */
export async function accessToken(): Promise<string> {
  const session = await ds.getSession();
  if (!session) throw new ApiError(401, SESSION_ENDED);
  return session.accessToken;
}

/** A failed call, as the form shows it. */
export function failed(error: unknown): ActionState {
  if (error instanceof ApiError) {
    return { ok: false, message: error.status === 401 ? SESSION_ENDED : error.message, details: error.details };
  }
  // Not the API's answer: a bug, so keep it in the server log.
  console.error(error);
  return { ok: false, message: 'Something went wrong. Try again.' };
}

/** An address someone typed, when it is a full http:// or https:// address. */
export function httpUrl(input: string): URL | null {
  try {
    const url = new URL(input);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}
