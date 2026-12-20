import { createDsNext } from '@open-earth-foundation/ds-app-sdk/next';
import { listApps } from './api';

/**
 * Sign in with DS for the shell. The shell is an OAuth client like every app
 * (client ds-shell). Signing out of the shell signs out of every app: its
 * sign-out page loads each app's front-channel logout, then ends the DS session.
 */
export const ds = createDsNext({
  frontchannelLogoutUrls: async () =>
    (await listApps()).map((app) => app.frontchannelLogoutUrl).filter((url): url is string => Boolean(url)),
});
