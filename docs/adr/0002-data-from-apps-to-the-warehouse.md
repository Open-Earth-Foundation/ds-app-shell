# ADR 0002: Data from apps to the data warehouse

- **Status:** Proposed (20 December 2026), for the team review on 21 December
- **Proposed by:** Pablo (CC-1427, data flow to the warehouse), on the branch `pablo/app-shell-v0`
- **To decide with:** the owners of `ds-data-architecture` and `core-records` [confirm who], Milan (roles and tenancy, CC-1428), Tati (App SDK, CC-1186), Cephas (identity service)

## Context

What is agreed or planned, from the repositories:

- **The warehouse** has three layers: raw, staging and marts (`ds-data-architecture`). `ds-infra` plans a `warehouse` Aurora PostgreSQL database per environment, apart from the `system`, `apps` and `engines` databases.
- **Each app has its own API and database.** Data comes in through the apps' APIs, never straight into a database.
- **Report pulls a "Ready to Report" snapshot**, one way: an inventory is locked, then Report reads that version.
- **Contracts.** `ds-data-architecture/contracts/` has one YAML file per provider-to-consumer pair (`<provider>-to-<consumer>.yaml`): each value with an id, a description, a rule and an SQL query over one inventory, `:inventory_id`, "in its locked Ready to Report version".
- **Reading** goes through `core-records` (a placeholder today), with row-level security by tenancy. The Prototype Lab's base flow: "Records, Report and Monitor read the marts, with row-level security by tenancy."

What isn't there yet: `core-records` itself, the DS AWS account, organisations in the identity service (`org_ids` is always empty), and service-to-service tokens (the identity service grants `authorization_code` and `refresh_token` only).

## Proposal

This branch runs it end to end on a laptop: the Dummy app (`examples/dummy-app`), a local stand-in for core-records (`services/records`) and a local warehouse database (`warehouse-db`).

1. **The app writes a snapshot when data becomes final.** When an inventory is made Ready to Report, the app locks it and, in the same database transaction, runs its contract's queries and stores the values as a snapshot (an outbox). Nothing is lost if the warehouse is down, and the snapshot is exactly what the contract says.
2. **The manifest says where.** `records: { snapshotsUrl, contract }` in `ds-app.json` (schema v0, optional). The App Registry is how the warehouse finds every app's data.
3. **The warehouse reads, the app doesn't write.** The records service reads `snapshotsUrl?after=<cursor>` with the app's key, in order, and remembers its cursor. The app calls `POST /loads` when something is new, so it lands in a second; the service also looks every minute. The key goes only to the app's own origin, never to another address a manifest names.
4. **raw → staging → marts.** Raw keeps each snapshot as sent, never changed. Staging has typed rows for the contracts the warehouse knows (`dummy-to-warehouse` here); anything else stays in raw. Marts are views for apps.
5. **Reading with the person's own token.** `GET /me/inventories` takes the person's DS access token, asks the shell API who it is (or whom an OEF admin is viewing as), and reads the marts as a role under row-level security. Each person sees their own rows.

### What is local only

- **The records service** is a stand-in, not a design for core-records.
- **The key** is a shared secret per app, in `.env`. In the DS it should be a token from the identity service (client credentials); see the proposals for Cephas.
- **Tenancy is by person**, because there are no organisations in the token yet. With organisations, the row-level security policy changes from `owner_sub` to the city or organisation.

## Options considered

| | The app pushes to the warehouse | The warehouse reads the app's database (change data capture) | **The warehouse reads the app's API (proposed)** | An event bus |
| --- | --- | --- | --- | --- |
| Data through the app's API only | yes | **no**: reads the database | yes | yes |
| What the app has to build | retries, a write key for the warehouse | nothing, but its tables become a contract | an endpoint and an outbox table | a producer |
| Nothing lost if one side is down | the app must retry | yes | yes: cursor and outbox | yes |
| Needs new infrastructure | no | yes | no | yes (and the DS AWS account) |
| Fits "Report pulls a snapshot" | no | partly | yes | partly |

## Consequences

- An app that hands data to the warehouse adds one table, one endpoint and a contract file. The SDK could offer the outbox and the endpoint (CC-1186).
- A Ready to Report version never changes. Correcting it means a new version and a new snapshot; the marts show the latest.
- The contract's queries run against the app's own tables, so the app owns its schema and the warehouse only sees the values.

## Open questions

1. **Who owns core-records**, and is this read-through-the-API shape what it should do?
2. **Service tokens.** Client credentials in the identity service instead of shared keys?
3. **Tenancy.** By city, by organisation, or by programme, once the identity service has them (CC-1428)?
4. **Contract versions.** What happens to staging when a contract changes: a new file name, or a version field?
5. **Where contracts live.** In `ds-data-architecture` (as today), in each app's repository, or both with a check that they match?
