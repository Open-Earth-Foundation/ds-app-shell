# Demo script: App Shell v0 (about 10 minutes)

For the team review (Monday 21 December) and the C40 / GCoM demo (Tuesday 22 December).

You stay signed in as the **OEF admin** from start to finish. To show what a city user sees, you **view as** Elena Vidal (a city user) from the admin's account: no second sign-in, no second browser.

Every step below is checked by a test that clicks through it in a real browser: `e2e/tests/demo-script.spec.ts`.

**What is real and what is an example.** The nine apps of the Prototype Lab are all **in design**: none is built yet, and the home says so. The **Dummy app** is an example app, with example data from the Prototype Lab (Riverton is a simulated city). It is there to show how any app works in Digital Service: signing in, its own data, and handing final data to the data warehouse. **Dummy app 2** is a second example app, which you register live.

## Before you start (10 minutes ahead)

1. Check that `.env` has `IDENTITY_BUILD_CONTEXT=https://github.com/Open-Earth-Foundation/core-identity-service.git#pablo/ds-sign-in` (the identity proposal branch). It gives the sign-in page in the Digital Service look, OpenEarth Identity's admin pages and developers' own apps. Without that line the sign-in page is develop's: "OpenEarth Identity", three fields. If you just added the line, run `DS_REBUILD_IDENTITY=1 ./scripts/dev.sh` in step 2.
2. `./scripts/dev.sh` and wait for "Digital Service is running". Keep the terminal: it shows the OEF admin's email and password.
3. Warm up and check everything in one go: `./scripts/dev.sh reset-demo`, then in another terminal, `cd e2e && npx playwright test demo-script`. It runs this whole script in about 20 seconds, so every page is compiled before the audience sees it. It should say `1 passed`.
4. `./scripts/dev.sh reset-demo` again. This puts everything back: Dummy app 2 isn't registered, no one is viewing as anyone, Elena has two Ready to Report inventories (2025 and 2026) and the data warehouse has them, the admin has nothing yet, and the demo developer's Tree planting tracker is in testing, with nothing asked or approved.
5. Open a **private browser window** (no one signed in), Chrome, at http://localhost:3000. Zoom so the top bar is readable on the projector. Digital Service is always light, even on a Mac set to dark.
6. Have Dummy app 2's address ready to type: `http://localhost:3102`.

## 1. One sign-in (1 minute)

**Click:** **Sign in** at the top right of the landing page. The page says **Sign in to Digital Service**, with the Digital Service logo. Enter the OEF admin's email and password.

**Say:**
- "This is the front door of Digital Service. The words, the steps of the journey and the apps come from the Prototype Lab."
- "Signing in happens once, at the identity service: the same one CityCatalyst's sign-in grew into. Every app trusts it. It shows the name and logo of the app that sent you, and 'Secured by OpenEarth Identity' at the foot."
- If asked about the code: "Only people who turned on an authenticator are asked for a code, after their password."

## 2. The home: all of Digital Service (1 minute)

**Show:** the home, "Welcome, Noor". Point at the steps: Plan, Implement, Monitor, Report, Across the journey, and **Other**. There's no **From the data warehouse** yet: it appears once something is Ready to Report. Point at the two admin buttons, **Manage apps** and **View as someone**: "Only OEF admins see these." Open the **nine-square menu** at the top right, and close it with Escape.

**Say:**
- "Every app of Digital Service, by step of the journey. The nine apps from the Prototype Lab are in design, and they say so: none of them is built yet."
- "Under Other is the Dummy app: an example app we use to show how any app works here."
- "The list isn't written into the page. It comes from the App Registry, which is what lets us add apps without releasing the shell."

## 3. An app, from sign-in to the data warehouse (3 minutes)

**Click:** **Dummy app** (under Other).

**Say:**
- "I didn't sign in again. The Dummy app is a separate application, with its own database and its own release. It picked up my session by itself."
- "Same top bar, same design system: its components, its charts, its tokens. The badge says it plainly: example data, Riverton is a simulated city."

**Click:** **Start with the example inventory**. You land on the **Inventory** tab. Change **Waste** to `190000` (the total adds up as you type), then **Save draft**.

**Say:** "Riverton's 2026 inventory, as a draft, in the Dummy app's own database. I can change it as much as I like."

**Click:** **Mark Ready to Report**. A dialog lists the figures about to be locked: **Mark Ready to Report** again. The page says "Riverton 2026 inventory is Ready to Report. It is locked now, and the data warehouse has it."

**If there's time, show:** **Overview** (key figures, emissions by sector, Riverton's trend against its 2030 target), a sector's details on **Inventory**, **Sources** (where each figure comes from, and what isn't estimated), **Settings** (tonnes or kilotonnes, which sectors the charts show).

**Say:**
- "Ready to Report locks it. At that moment the app writes down exactly the values a contract lists: year, city, total, each sector. The contract is a file anyone can read."
- "The data warehouse then reads those values through the app's API. It never reads the app's database."

**Click:** the app's own logo at the top left ("Dummy app, part of Digital Service"): you stay in the Dummy app. Then the **nine-square menu**, then **Back to your home**.

**Show:** **From the data warehouse** now shows "Riverton 2026 inventory, 1,468,000 t CO₂e, Ready to Report in Dummy app".

**Say:** "This figure didn’t come from the app. It came back from the data warehouse: raw, then staging, then the part apps read. In the Prototype Lab’s design, Report and Monitor read from there too."

## 4. Admin: register an app, choose its step, move it, change it, remove it (2½ minutes)

**Click:** **Manage apps**. Type `http://localhost:3102` in **Address of the app**. In **Step of the journey**, choose **Monitor**. Then **Register app**. The page says "Dummy app 2 is installed. It is on the home now, under Monitor."

**Say:**
- "This is how an app joins Digital Service. The team publishes a short description of their app at a standard address. An OEF admin registers that address and decides where it shows in the journey."
- "The shell reads the description, checks it, and the app is in. No release of the shell, no change to its code."
- If asked what app teams must do: the landing page has **Be part of Digital Service**, and **For app teams** in its footer, with the rules every app follows.

**Click:** **Home**. Under **Monitor.**, **Dummy app 2** is there. Open it, then the **nine-square menu** and **Back to your home**.

**Say:** "And it opens signed in, like the others."

**Click:** **Manage apps**. On Dummy app 2's row, choose **Plan** in its step, then **Move**. The row says "Dummy app 2 is under Plan now." **Home**: it is under Plan.

**Say:** "If we put an app in the wrong place, moving it is one click. Nothing changes in the app."

**Click:** **Manage apps**. On Dummy app 2's row, **Mark as in design**. Then **Home**: Dummy app 2 is still listed, marked "In design", and can't be opened.

**Say:** "An admin decides what cities can open. In design means listed, not open yet."

**Click:** **Manage apps**. On Dummy app 2's row, **Remove**, then **Remove app** in the dialog. The page says "Dummy app 2 is removed." **Home**: it's gone.

## 5. View as a city user (2 minutes)

**Click:** **View as someone**. The page lists the people who have signed in. On **Elena Vidal**'s row, **View as**.

**Say:** "Support often needs to see what a city user sees. As an OEF admin I can view Digital Service as Elena, without her password. Read only, for 30 minutes, and every view is recorded."

**Show:** the home, now "Welcome, Elena", with a yellow banner: "You are viewing Digital Service as Elena Vidal". **From the data warehouse** shows her two inventories: 2026 at 1,477,300 t CO₂e, "−2.4 % vs 2025", and 2025. The **Manage apps** and **View as someone** buttons are gone: Elena isn't an admin.

**Say:** "These are Elena's figures, not mine. The warehouse returns each person's own rows only."

**Click:** **Dummy app**.

**Say:**
- "Elena's inventories, from the Dummy app's own database. Both are Ready to Report."
- "Read only: nothing to save or submit. The app itself refuses changes while I'm viewing as someone, so I can't change her data by mistake. The charts and tabs still work, because they only show things."

**Click:** **Stop viewing** in the banner. You're back home as yourself, "Welcome, Noor", and the banner is gone.

## 6. Sign out everywhere (30 seconds)

**Click:** the avatar, then **Sign out**.

**Say:** "One sign-out ends the session in every app and at the identity service." Open http://localhost:3101 to show the Dummy app asks to sign in again.

## If someone asks

- **"Is the Dummy app a real app? Are Inventory and Risk assessment built?"** No. The Dummy app is an example with example data from the Prototype Lab; Riverton is a simulated city. Inventory, Risk assessment and the other seven are in design.
- **"Why separate apps and not one big application?"** Each team keeps its pace and its tools, and a problem in one app stays in that app. The shell is what makes them feel like one product. The trade-offs are in ADR 0001 (`docs/adr/0001-how-apps-plug-into-the-shell.md`).
- **"Where does the data go?"** Each app keeps its own data. When data is final (Ready to Report), the app hands a snapshot to the data warehouse, as a contract says, and other apps read it from there. Here it runs on this laptop: a stand-in for the records service and for the warehouse database. ADR 0002 (`docs/adr/0002-data-from-apps-to-the-warehouse.md`).
- **"Can apps appear inside the shell instead of opening on their own?"** It's possible, app by app: the description each app publishes already has a place for it. Opening on their own is simpler and safer, and it works in every browser, so that's what ADR 0001 proposes for now.
- **"Will each app have a Digital Service address?"** That's the proposal in ADR 0003 (`docs/adr/0003-an-address-for-each-app.md`): each app gets one under the Digital Service domain, chosen when it is registered. The name and domain aren't chosen yet.
- **"Can an admin change things while viewing as someone?"** No. Viewing as someone is read only, ends after 30 minutes, and each one is recorded with who, whom and when. Apps check it on their own server, not only in the page.
- **"Who can see which app?"** Today, everyone signed in sees every live app, and the only role is the OEF admin. The MVP roles are agreed: City Manager, City User, Support Group Manager, Organisation Admin and OEF Admin (the system model in `ds-data-architecture`, `taxonomies/system/role.csv`). Building them in the App Shell is CC-1428 (roles) and CC-1429 (invitations).
- **"Who keeps the accounts?"** OpenEarth Identity, the sign-in service: one account for every Digital Service app. It knows who you are; what you can do is decided in Digital Service, by your role.
- **"Who sets up an app's sign-in?"** The Tech Team, in OpenEarth Identity's admin. Open http://localhost:4000/admin/apps/ in the same window: as the OEF admin you are already signed in there. It lists every app that signs in with an OpenEarth account; open **Digital Service** to show the preview of its sign-in page, its client ID, and the **Protected app** note: the shell's own sign-in can't be deleted or given a new secret there. To show a secret, which is shown only once, register a test app with **Register an app**, then delete it. It's like registering an app for "Sign in with Google", in our own service. (Proposal branch `pablo/ds-sign-in`, as in step 1 of Before you start.)
- **"Can a partner put their own app in Digital Service?"** Yes, self-service, with the Tech Team approving the first app (OpenEarth Identity from the proposal branch, as above). To show it, open a **Chrome Guest window** (the profile menu, then **Guest**), because a second private window would share your session. Sign in there as the demo developer, Sam Okafor (`dev.sh` prints the email and password). On **For app teams**, click **Register your app**: this is **Your apps**, where a developer registers an app and gets its client ID and secret at once. Their example app, the **Tree planting tracker** (http://localhost:3103), is **in testing**: only Sam can sign in to it. In its card, under **Ask to put it on the home**, enter `http://localhost:3103`, choose **Implement**, say who is behind it and what it does for cities, then **Ask the Tech Team**. Back in your own window, **Manage apps** shows it under **Waiting for review**: **Approve** puts it on everyone's home and approves Sam, whose next apps go on the home at once. The Tech Team sees those under **Put on the home by developers** and can **Take down** any of them. Checked by `e2e/tests/self-service.spec.ts`. Run `./scripts/dev.sh reset-demo` afterwards.
- **"Is this the final look?"** No. It uses GDS 0.1.2, the design system as released today, in its neutral look, as the team agreed on 18 December. The apps menu adds GDS's Drawer, which is on GDS's main branch but not in a release yet. The look Carlos showed on the 17th is GDS 1.0, which isn't released yet.
- **"Is this the real name and address?"** No. The name isn't final, so it runs on this laptop only.

## If something goes wrong

- **A page is slow the first time:** development mode compiles pages on first visit. Run the warm-up (step 3 of "Before you start"), then `./scripts/dev.sh reset-demo`.
- **"Signing in didn't work":** the identity service restarted. Sign in again.
- **Dummy app 2 is already on the home, the banner is still there, or the admin already has an inventory:** `./scripts/dev.sh reset-demo`, then reload.
- **Elena isn't in the "View as someone" list:** `./scripts/dev.sh reset-demo` adds her.
- **"The data warehouse picks it up within a minute" instead of "has it":** the records service was slow to answer. Reload the home after a minute.
- **"The data warehouse can't be reached right now" on the home:** the records service stopped. Stop `dev.sh` with Ctrl-C and start it again.
- **Nothing starts:** Docker isn't running, or a port is taken. `dev.sh` says which.
