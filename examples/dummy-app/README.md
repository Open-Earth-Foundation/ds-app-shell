# Dummy app (dummy-app)

An example Digital Service app with example data. It shows, end to end, what an app does in Digital Service: sign in with DS, the DS top bar, its own database, and handing final data to the DS data warehouse. **Example data only**: Riverton is a simulated city, and the figures are the Prototype Lab's (`data/points.json`, "Michael v3"). Nothing here is a real app or real data.

Seeded in the App Registry as **Dummy app**, step **Other**, live, at http://localhost:3101.

| What | Where |
| --- | --- |
| Sign in with DS (silent single sign-on, refresh, sign-out through the shell) | `src/lib/ds.ts`, `src/proxy.ts`, `src/app/auth/[action]/route.ts` |
| The DS top bar: the app's own start page, the apps menu with the way home, light or dark | `src/app/layout.tsx` |
| Its manifest, with where the warehouse reads its data (`records`) | `src/ds-app.ts`, `src/app/.well-known/ds-app.json/route.ts` |
| A health check | `src/app/api/health/route.ts` |
| Its own data: inventories by sector, Draft or Ready to Report | `migrations/`, `src/lib/db.ts`, `src/app/page.tsx` |
| The contract with the warehouse, in `ds-data-architecture`'s format | `contracts/dummy-to-warehouse.yaml`, `src/lib/contract.ts` |
| Snapshots for the warehouse (an outbox), read with a key | `src/app/api/records/snapshots/route.ts`, `src/lib/records.ts` |

## What a person does

1. **Start with the example inventory**: Riverton's 2026 inventory, as a draft.
2. Change any sector's figure, **Save draft**.
3. **Mark Ready to Report**: the inventory is locked. In the same transaction the app runs the contract's queries and writes a snapshot of the values. Then it tells the warehouse there is something new.
4. The warehouse reads the snapshot through this app's API (never its database), and the person's Digital Service home shows the figure, read back from the warehouse's marts.

While an OEF admin views as someone, the page shows that person's inventories, read only, and the server actions refuse to change anything.

## Run it

`scripts/dev.sh` at the top level does everything. On its own: `cp env.example .env.local`, fill in the client secret, a session secret and the records key (the same as the warehouse's `APP_RECORDS_KEYS`), then `npm install` and `npm run dev`. The migrations run when the server starts (`src/instrumentation.ts`).

## Stack

Next.js 16 (App Router), React 19, `@open-earth-foundation/gds-react`, the DS App SDK (`packages/app-sdk`), `pg`, `yaml` (to read the contract). Made from `examples/app-template` with `scripts/new-app.mjs`.
