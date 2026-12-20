# Records service (local stand-in)

**LOCAL STAND-IN for core-records**, which is a placeholder today. It is not a design for core-records: it shows the data path the data architecture describes working end to end, on a laptop, so the team can see it and argue about it. Why it is built this way: [ADR 0002](../../docs/adr/0002-data-from-apps-to-the-warehouse.md).

```
App (its own database) → snapshot, as its contract says → raw → staging → marts → the shell
```

- **The warehouse** is one local Postgres (`warehouse-db`, port 5438) with the three layers: `raw` (what each app sent, never changed), `staging` (typed rows per contract), `marts` (what apps read). In the DS it would be Aurora; nothing here depends on the DS AWS account.
- **Loading.** An app lists its snapshots endpoint and contract in its manifest (`records`). This service finds it through the App Registry (`GET /apps/:id`) and reads new snapshots with the app's key, after its last cursor. Apps call `POST /loads` when something is new; it also looks every minute (`POLL_SECONDS`), so nothing is lost if it was down. The key is sent only to the app's own origin.
- **Reading.** `GET /me/inventories` takes the person's DS access token, asks the shell API who that is (or who an OEF admin is viewing as), and reads `marts.inventory` as the `marts_reader` role. Row-level security returns that person's rows only. Tenancy is by person for now: the identity service gives no organisation yet (`org_ids` is empty).
- **Contracts it reads into staging:** `dummy-to-warehouse` (`src/contracts.ts`). A snapshot under another contract stays in `raw`.

| | |
| --- | --- |
| `POST /loads` | `{ "app": "dummy" }`, with `Authorization: Bearer <the app's records key>` |
| `GET /me/inventories` | with `Authorization: Bearer <the person's DS access token>` |
| `GET /health` | |

## Run it

`scripts/dev.sh` does it (port 3200). On its own: `cp env.example .env.local`, set `APP_RECORDS_KEYS`, then `npm install` and `npm run dev`. It applies `migrations/` at start. Node 22.18 or later runs the TypeScript directly; `npm run typecheck` and `npm test` check it.
