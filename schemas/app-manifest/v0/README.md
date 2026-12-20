# ds-app.json v0

What a Digital Service app tells the App Shell about itself. Every app serves it at `/.well-known/ds-app.json`; an OEF admin registers the app by its address, and the shell reads, checks and stores it. Schema: [`ds-app.schema.json`](ds-app.schema.json) (JSON Schema 2020-12). Examples: [`examples/`](examples/).

| Field | Required | Meaning |
| --- | --- | --- |
| `manifestVersion` | yes | `"0"` |
| `id` | yes | Stable app id. Reuse the `ds-data-architecture` Application id when there is one (`ghgi`, `crva`, `cap`, `report`). Lower case, digits, dashes. |
| `name`, `tagline` | yes | As the person sees them on the home and in the apps menu. Programme words only. |
| `stage` | yes | `Plan`, `Implement`, `Monitor`, `Report`, `Across the journey` or `Other`: where it sits on the home. The OEF admin can choose another step at registration. |
| `workstream`, `ownerSquad` | yes | Who builds it. |
| `status` | yes | `live` (opens) or `in-design` (shown, doesn't open). |
| `version` | yes | Semantic version of the app. |
| `entryUrl` | when live | Where the app starts. |
| `launch.mode` | yes | `link` (opens on its own). `embedded` is reserved for later (ADR 0001). |
| `auth.oidcClientId` | yes | The app's OAuth client in the identity service. |
| `auth.requiredPermission` | no | `view-app` (default). Declared now, enforced when roles arrive (CC-1428). |
| `icon` | no | A name from the shared icon set (`activity`, `shield`, `list`, `target`, `flag`, `coins`, `eye`, `clipboard`, `book`, `grid`, `file`, `database`) or an `https://` address. |
| `healthUrl` | no | Answers 200 when the app is up. |
| `frontchannelLogoutUrl` | no | Loaded in a hidden frame when the person signs out of Digital Service. |
| `records.snapshotsUrl`, `records.contract` | no | Where the data warehouse reads the app's snapshots, and the contract they follow (ADR 0002, proposed). |
| `x-…` | no | Anything else a team wants to add. Other unknown fields are refused. |

## Versions

A change that existing manifests still pass (a new optional field) stays in v0. A change that would refuse an existing manifest is v1, in a new folder; the API then accepts both while apps move over.

`api/src/registry/ds-app.schema.v0.json` is a copy the API bundles: `cd api && npm run schema:sync` after a change here (a test checks they match).
