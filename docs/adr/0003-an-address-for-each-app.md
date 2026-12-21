# ADR 0003: An address for each app

- **Status:** Proposed (20 December 2026). Nothing is built: the domain isn't chosen.
- **Proposed by:** Pablo, on the branch `pablo/app-shell-v0`
- **To decide with:** the owners of `ds-infra` [confirm who], Milan (App Shell), Cephas (identity service)

## Context

An app team may host its app anywhere, say at `app2.example.com`. People should still reach it at a Digital Service address, and every app should work the same way: sign in with Digital Service, the DS top bar, the manifest.

What `ds-infra` plans today (read only, `modules/dns` and `envs/ds-dev`): a base domain that isn't decided, with the entry points `ds.` ("Workspace shell and the DS apps"), `id.`, `api.`, `mcp.` and `data.`, all pointing at one edge router (namespace `edge`). One Next.js deployable per app in the `apps` namespace.

Two things depend on the choice:

- **Sign-in.** Each address is its own origin, with its own cookies. Two live addresses for one app mean two sessions and two OAuth redirect URIs.
- **Same site.** Apps under one domain are "same site": front-channel sign-out, shared cookies and embedding later keep working. Apps on other domains are third-party to the shell, and browsers block their cookies in frames.

## Options

1. **A path under the DS entry point**, `ds.<domain>/app2/`. One origin for the shell and every app. Simplest DNS. But apps share one origin: one app's script can reach another's pages and readable cookies, every app needs a base path, and one app's security headers affect the others.
2. **A subdomain per app**, `app2.ds.<domain>`, chosen when the app is registered. One wildcard DNS record and one wildcard certificate to the same edge router; the router sends each name to the app's origin, from the App Registry. Each app is its own origin (the browser keeps them apart) and all are the same site.
3. **The team's own domain only**, `app2.example.com`. Nothing to run, but cross-site: sign-out in frames and embedding break, and Digital Service has no address of its own for the app.

## Proposal

Option 2, with one rule: **the Digital Service address is the app's only public address.** The team's own address becomes the origin behind the edge router (or redirects to the DS address). The app's `entryUrl`, OAuth redirect URIs and `DS_APP_URL` use the DS address.

- **At registration** the OEF admin chooses the subdomain, as they choose the step of the journey now: lower-case letters, digits and dashes, unique, and not a reserved name (`ds`, `id`, `api`, `mcp`, `data`, `www`, `admin`…).
- **The registry is the source of truth.** The edge router reads it, so registering, pausing or removing an app changes its routing without a deploy.
- **The rules every app follows** are the ones on the shell's **For app teams** page (`/developers`): Sign in with Digital Service only, the manifest, the DS top bar and GDS, its own data, data to the warehouse through a contract.

## Ideas that go with it

- **Check an app when it is registered**, not only its manifest: that its health check answers, that its OAuth client exists in the identity service, that it signs in silently (the CC-1187 matrix, run by the shell).
- **Teams ask, admins approve.** A developer already asks to put their app on the home with its address, and the Tech Team approves it (README, "Developers register their own apps"). The subdomain would be one more field in that request.
- **Locally, `*.localhost`** resolves to the laptop in most browsers, so `app2.localhost` could stand in for the subdomain in the demo, behind a small proxy.

## Open questions

1. **The domain**, and whether apps sit under `ds.<domain>` or directly under `<domain>`. The name isn't final.
2. **Who runs the edge router** and reads the registry: `ds-infra`'s edge, or a part of the shell?
3. **Apps hosted outside the DS account**: proxy through the edge, or a DNS record that points straight at them (then the team serves the certificate)?
