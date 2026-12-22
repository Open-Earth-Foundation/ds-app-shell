# ADR 0004: Apps that already exist

- **Status:** Proposed (22 December 2026). Nothing in it is built.
- **Proposed by:** Pablo, on the branch `pablo/app-shell-v0`
- **To decide with:** Milan (App Shell), Cephas (identity service), Joaquin (partners, and the legal check on the identity service), and the team of each app that joins [confirm who]

## Context

[ADR 0001](0001-how-apps-plug-into-the-shell.md) and the **For app teams** page (`/developers`) describe a new app. It starts from the template, signs in with Digital Service only, and wears the Digital Service top bar from its first day. That fits an app built for Digital Service.

Some apps already exist. They have their own sign-in, their own users and their own data, and people use them today. On the team call of 22 December, Joaquin raised it: partners that run their own platforms will start to join next year, they may not want to replace their sign-in, and some of them want to stay the owners of their users. Rebuilding can't be the only way in.

What is known today:

- **CityCatalyst.** The identity service is extracted from CityCatalyst's own authorization server (`core-identity-service`, README, "Where this comes from"). CityCatalyst's users can be copied into it with their ids kept, so a person's `sub` is their CityCatalyst user id (`npm run db:copy-from-citycatalyst`). CityCatalyst signing in through the identity service is planned (`core-identity-service/docs/architecture.md`, section 2). The GHGI and HIAP code inside CityCatalyst will move into Digital Service apps in waves (Pablo, 15 December, `#subgrant_c40-gcom_admin`).
- **Partner platforms.** Coming next year, as Joaquin said on the call [confirm which, and when].
- **What the shell checks.** Schema v0 requires `auth.oidcClientId`: every app names its own OAuth client. A developer's app goes on the home only when its manifest names the client they registered (README, "Developers register their own apps").
- **What the identity service sends.** `sub`, `email` and `name`. Not `email_verified` yet (`IdentityClaimsService.ts`; proposal 1 in [the proposals for the identity service](../identity-proposals-for-cephas.md)).

## What we compared them on

1. **What the app team changes**, and how much.
2. **One account**: does a Digital Service account open the app?
3. **Who keeps the accounts**: the app, or OpenEarth Identity.
4. **One product**: the Digital Service top bar, the apps menu, the way home.
5. **Sign-out**: does signing out of Digital Service sign the person out of the app?
6. **Data**: can other Digital Service apps use the app's data?
7. **What Digital Service has to add.**

## Options

### 1. A link on the home

The app stays as it is. Its tile on the home opens it, and it keeps its own sign-in.

- **The app team** writes a manifest. If the app can't serve `/.well-known/ds-app.json` yet, the team sends the manifest to the Digital Service Tech Team, who registers it.
- **The shell** lists the app with the others, under its step of the journey. The tile says the app has its own sign-in, and opens it in a new tab, because the app has no way back to the home.
- **A person** opens it from their home and signs in again, with the app's own account.
- **Trade-offs.** The least work, and nothing changes for the app's users. But it is a bookmark: two accounts, no top bar, and signing out of Digital Service doesn't reach it. Digital Service roles can't decide who uses it.

### 2. Sign in with Digital Service, beside the app's own sign-in

The app adds a "Sign in with Digital Service" button to its sign-in page. Its own sign-in stays, for everyone else.

- **The app team** registers an OAuth client in **Your apps** and adds an OpenID Connect client: the App SDK for a Next.js app, or any OpenID Connect library. On a person's first sign-in it makes a local account for them, keyed by `sub`, or links an existing one (option 3). The manifest's `entryUrl` points at a route that tries silent sign-in (`prompt=none`), so a person who comes from the home lands signed in.
- **The identity service** needs nothing new. A client a developer registers is third-party, so people see a consent screen the first time. The Tech Team can register it as first-party instead.
- **The shell** needs nothing new: this is today's manifest.
- **A person** with a Digital Service account opens the app from their home and is signed in. People without one sign in as before.
- **Trade-offs.** One account opens the app, and the app keeps its accounts, which is what partners asked for. But the app runs two kinds of sign-in, and a person who has both accounts gets two in the app unless they are linked (option 3). The app may keep its own look, without the top bar.

### 3. Linking accounts

This goes with option 2. A person with an account in the app and one in Digital Service ends up with one account in the app, which opens both ways. There are two ways to get there.

**a. Link when the person signs in.** The first time someone signs in with Digital Service, the app looks for accounts with the same email. If there is one, the app asks the person to prove it is theirs: sign in once with the old password, or open a link sent to that address. Then it stores the `sub` on that account. Never link on the email alone. Until the identity service sends `email_verified`, anyone can sign up with someone else's address; and even then, a matching email is a hint, not proof.

**b. Move the accounts into OpenEarth Identity.** Copy the app's accounts into the identity service, keeping each account's id as its `sub`, as is planned for CityCatalyst. No link is needed afterwards: the app's ids and Digital Service's are the same. Password hashes carry over only when they are bcrypt, as in the identity service; otherwise people set a new password the first time. This needs the app's owner, and the terms its users agreed to, to allow OpenEarth Identity to hold the accounts.

Duplicates:

- **Two accounts in the app with the same email**, for example in a different letter case: the link step shows them, and the person picks one. The others stay as they are.
- **One person, two emails** (work and personal): the person can link an account with another email, after the same proof.
- **An email that already belongs to another account in the identity service**: the copy (b) stops and writes nothing, as `db:copy-from-citycatalyst` does. Those accounts are sorted out one by one.
- **Unlinking**: the app's account settings let a person unlink Digital Service, and the app's support can too.

**Trade-offs.** Careless linking is how accounts get taken over, so the link step needs the proof and its own tests. Moving the accounts (b) is cleaner, but only where OpenEarth Identity may hold them.

### 4. A full move

The app becomes a Digital Service app like a new one: the App SDK (or its own OpenID Connect client, with the same rules), `DsFrame` and GDS, the manifest, a health check, front-channel logout, and `getViewer()` for View as. Its own passwords go, once its accounts are moved or linked (option 3).

- **A person** can't tell it from an app built for Digital Service.
- **Trade-offs.** The most work: the look moves to GDS, and every page goes into the frame. It fits an app that is being rebuilt, or moved into Digital Service, anyway, like the GHGI and HIAP code in CityCatalyst.

### 5. Data only

The app stays apart, with or without a tile, and hands data to the warehouse through a contract, as [ADR 0002](0002-data-from-apps-to-the-warehouse.md) proposes: a snapshot table, an endpoint, a contract file, and `records` in its manifest.

- **The shell** needs a registry entry that isn't on the home, because the registry is how the warehouse finds an app's data.
- **The warehouse** needs to know whose data it is. Rows are keyed by the person's `sub` today. An app without Digital Service sign-in has no `sub`, so its data needs tenancy by city or organisation (ADR 0002, open question 3).
- **A person** sees the app's data in other Digital Service apps, as its contract says.
- **Trade-offs.** It goes with any of 1 to 4 and doesn't touch sign-in. It waits on the warehouse decisions in ADR 0002.

### How they compare

| | 1. A link | 2. Sign in with Digital Service | 3. Linked accounts | 4. A full move | 5. Data only |
| --- | --- | --- | --- | --- | --- |
| **The app team changes** | Nothing; writes a manifest | Its sign-in page: one button and an OpenID Connect client | A link step (a), or a copy of its accounts (b) | Sign-in, look, manifest, health check, sign-out | A contract, a snapshot table, an endpoint |
| **One account** | No | Yes, for people who use the button | Yes: one account, two ways in | Yes | Not about sign-in |
| **Who keeps the accounts** | The app | The app | The app (a), OpenEarth Identity (b) | OpenEarth Identity | The app |
| **Top bar and apps menu** | No | If the app adds them | As in 2 | Yes | No |
| **Signing out of Digital Service** | Doesn't reach it | Reaches it with front-channel logout, on the same site | As in 2 | Reaches it | Not about sign-in |
| **Its data in other apps** | No | No | No | With 5 | Yes |
| **What Digital Service adds** | Own sign-in in the manifest, and a tile that says so | Nothing | `email_verified` in the tokens (a); an import for other apps (b) | Nothing | A registry entry off the home; tenancy |

## Proposal

**An existing app takes these one at a time.** The usual path:

1. **Start with a link (1).** It costs the app nothing and puts it on everyone's home.
2. **Add Sign in with Digital Service (2), with linking (3a),** when the team can change its sign-in page. People get one account; the app keeps its own.
3. **Move fully (4)** when the app is being rebuilt or moved into Digital Service anyway. Move its accounts (3b) where OpenEarth Identity may hold them.
4. **Data only (5), at any step**, as soon as other apps need the app's data.

Where each kind of app is likely to stop:

- **OEF's own apps, starting with CityCatalyst:** 3b and 4. The identity service already comes from CityCatalyst, and its GHGI and HIAP code moves into Digital Service apps.
- **Partner platforms that want to keep their users:** 2 with 3a, and 5. Digital Service is one more way in; their accounts stay theirs.
- **An app that can't change now:** 1, and 5 if its data is needed.

The For app teams page explains the five ways to app teams, in its section **Already have an app?**, and links here.

### What Digital Service would add

Nothing here is built.

- **For 1:** in the manifest, `auth.signIn`: `"digital-service"` (the default) or `"own"`, with `oidcClientId` required only for `"digital-service"`. Existing manifests still pass, so it stays schema v0. The home marks an own-sign-in tile and opens it in a new tab. There is no client to check, so the Tech Team approves such an app on Manage apps instead.
- **For 2:** nothing. The SDK could offer the "Sign in with Digital Service" button, in GDS, for an app that keeps its own look.
- **For 3:** `email_verified` in the identity service's tokens (proposal 1 for the identity service). An import for other apps, like `db:copy-from-citycatalyst`, that the Tech Team runs.
- **For 4:** nothing new.
- **For 5:** a registry entry that isn't on the home (`listed: false`, or a status of its own), tokens for services instead of shared keys (proposal 6 for the identity service), and tenancy by city or organisation.

## Consequences

Good:

- An app can join on its first day, and go further when its team is ready.
- Partners can keep their users and still give one account to people who have one.
- The rules on `/developers` stay the target for new apps. This ADR says when an existing app may differ, and for how long is the app team's choice.

Harder:

- Two kinds of apps on the home: some sign in with Digital Service, some don't. The tile has to say which.
- Apps with their own sign-in are outside Digital Service roles and View as, and signing out doesn't reach them.
- Linking accounts is security work for each app team. The For app teams page gives the rules; each app owns its link step.

## Open questions

1. **Which apps first**, and who owns each: the GHGI and HIAP waves out of CityCatalyst, and which partner platforms [confirm].
2. **Holding a partner's accounts.** May OpenEarth Identity hold another organisation's users, and on what terms [confirm, with Joaquin's legal check on the identity service]? Until it is settled, partners link (3a); they don't move their accounts (3b).
3. **The look of an app with its own sign-in.** `/developers` says every app wears the top bar. May an app on option 1 or 2 keep its own look? This ADR says yes, and no for option 4.
4. **Access.** When roles come (CC-1428), who decides who may use a linked app: Digital Service, the app, or both?
5. **Sign-out.** Signing out of Digital Service reaches an option-2 app only through front-channel logout on the same site, or through back-channel logout (proposal 2 for the identity service). Is that enough for a partner?
6. **Tenancy for data-only apps.** Rows by city or organisation need organisations in the identity service, or a list the warehouse keeps [confirm which].
