# Risk assessment (crva-demo)

A Digital Service app to copy. It runs on its own: its own process and port, its own Postgres database, its own OAuth client in the identity service. It joins Digital Service through four things:

| What | Where |
| --- | --- |
| Sign in with DS (silent single sign-on, refresh, sign-out through the shell) | `src/lib/ds.ts`, `src/proxy.ts`, `src/app/auth/[action]/route.ts` |
| The DS top bar, with the way home and the apps menu | `src/app/layout.tsx` |
| Its manifest, which the shell reads when an OEF admin registers the app | `src/ds-app.ts`, `src/app/.well-known/ds-app.json/route.ts` |
| A health check | `src/app/api/health/route.ts` |

Everything else is the app's own: here, one table (`migrations/`) that saves one record per person, keyed by the DS user id.

## Make a new app from it

```bash
node scripts/new-app.mjs examples/my-app --id my-app --name "My app" --tagline "What it helps a city do" --stage Implement --port 3104
```

Then follow "Plug in a new app" in the top-level README.

## Run it

`cp env.example .env.local`, fill in the client secret and a session secret, then `npm install` and `npm run dev`. The migrations run when the server starts (`src/instrumentation.ts`). `scripts/dev.sh` at the top level does all of this for the demo apps.

## Stack

Next.js 16 (App Router), React 19, `@open-earth-foundation/gds-react` and the DS App SDK (`packages/app-sdk`), `pg` for the database. Why this stack: ADR 0001, "What an app team does".
