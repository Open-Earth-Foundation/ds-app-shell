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
3. **Mark Ready to Report**, then confirm in the dialog: the inventory is locked. In the same transaction the app runs the contract's queries and writes a snapshot of the values. Then it tells the warehouse there is something new.
4. The warehouse reads the snapshot through this app's API (never its database), and the person's Digital Service home shows the figure, read back from the warehouse's marts.

While an OEF admin views as someone, the page shows that person's inventories, read only, and the server actions refuse to change anything.

## What it shows of the design system

The page uses the GDS components and charts the way a real app would, in four tabs (`?tab=` keeps the open one). Every control either works or says it is an example.

| Where | GDS |
| --- | --- |
| Page | AppShell's PageHeader (the DS top bar stays the frame), Badge for "Example data" and "Read only", one Alert at a time for what the last action did, Tabs |
| Overview | Card, KeyFigure, Tooltip (the "i" buttons), StackedBarChart with a SegmentedControl to switch to ChartDataTable, LineChart with the 2030 target as a reference line, AppShell's Empty before there is an inventory |
| Inventory | TextField (the total adds up as you type, a Badge says "Unsaved changes"), Button, Dialog to confirm Mark Ready to Report, Table, Drawer with a sector's details (the Lab's sub-sectors and scopes, its sources) |
| Sources | EvidenceBox and Citation for the Lab's sources, MissingValue for what isn't estimated or doesn't occur, FileUpload (files are listed in the browser only, never uploaded, and it says so) |
| Settings | RadioGroup, Checkbox, Switch: how the Overview charts look, saved in this browser (`src/components/chart-preferences.ts`). A disabled Switch for email, marked "Coming soon" |

The Lab's context (sub-sectors, earlier years, sources, notation keys, the plan's target) is in `src/lib/example.ts`, word for word from the Prototype Lab. It never changes when someone changes a figure, and the page says where it comes from.

## Run it

`scripts/dev.sh` at the top level does everything. On its own: `cp env.example .env.local`, fill in the client secret, a session secret and the records key (the same as the warehouse's `APP_RECORDS_KEYS`), then `npm install` and `npm run dev`. The migrations run when the server starts (`src/instrumentation.ts`).

## Stack

Next.js 16 (App Router), React 19, `@open-earth-foundation/gds-react`, `@open-earth-foundation/gds-charts` with `highcharts` (commercially licensed: check the licence covers the product before shipping), the DS App SDK (`packages/app-sdk`), `pg`, `yaml` (to read the contract). Made from `examples/app-template` with `scripts/new-app.mjs`.
