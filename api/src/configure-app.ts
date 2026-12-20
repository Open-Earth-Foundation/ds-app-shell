import {
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';

/**
 * What main.ts and the e2e tests both apply: the testing app doesn't run
 * main.ts.
 */
export function configureApp(app: INestApplication): INestApplication {
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // Only the shell UI's server and the apps' servers call this API; browsers
  // don't. No CORS until a browser client needs it.
  return app;
}
