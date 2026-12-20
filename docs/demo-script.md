# Demo script: App Shell v0 (8 minutes)

For the team review (Monday 21 December) and the C40 / GCoM demo (Tuesday 22 December).

You stay signed in as the **OEF admin** from start to finish. To show what a city user sees, you **view as** Elena Vidal (a city user) from the admin's account: no second sign-in, no second browser.

Every step below is checked by a test that clicks through it in a real browser: `e2e/tests/demo-script.spec.ts`.

## Before you start (10 minutes ahead)

1. `./scripts/dev.sh` and wait for "Digital Service is running". Keep the terminal: it shows the OEF admin's email and password.
2. Warm up and check everything in one go: in another terminal, `cd e2e && npx playwright test demo-script`. It runs this whole script in about 20 seconds, so every page is compiled before the audience sees it. It should say `1 passed`.
3. `./scripts/dev.sh reset-demo`. This puts everything back: the example app isn't registered, no one is viewing as anyone, Elena has her saved records and the admin has none.
4. Open a **private browser window** (no one signed in), Chrome, at http://localhost:3000. Zoom so the top bar is readable on the projector.
5. Have the example app's address ready to type: `http://localhost:3103`.

## 1. One sign-in (1 minute)

**Click:** **Sign in** at the top right of the landing page. Enter the OEF admin's email and password.

**Say:**
- "This is the front door of Digital Service. Everything on it comes from the Prototype Lab: the words, the steps of the journey, the apps."
- "Signing in happens once, at the identity service: the same one CityCatalyst's sign-in grew into. Every app trusts it."

## 2. The home: all of Digital Service (1 minute)

**Show:** the home, "Welcome, OEF". Point at the steps: Plan, Implement, Monitor, Report, Across the journey. Point at the two admin buttons, **Manage apps** and **View as someone**: "Only OEF admins see these." Then open the **nine-square menu** at the top right, and close it with Escape.

**Say:**
- "Every app of Digital Service, by step of the journey. Two are live today, Inventory and Risk assessment; the others are in design, and they say so."
- "The list isn't written into the page. It comes from the App Registry, which is what lets us add apps without releasing the shell."

## 3. Open an app, already signed in (1 minute)

**Click:** **Inventory**.

**Say:**
- "I didn't sign in again. Inventory is a separate application, with its own database and its own release, built by its own team. It picked up my session by itself."
- "Same top bar, same design system: it says where I am, 'Inventory, part of Digital Service'."

**Click:** type `Riverton 2026` in **Inventory name**, **Save**, then reload the page.

**Say:** "Saved in Inventory's own database, and read back."

**Click:** the lockup at the top left ("Inventory, part of Digital Service") to go home. Open **Risk assessment**, then the lockup again to go home.

**Say:** "Back home in one click. Risk assessment: another team's app, same session, same frame."

## 4. Admin: add an app, change it, remove it (2 minutes)

**Click:** **Manage apps**. Type `http://localhost:3103` in **Address of the app**, then **Register app**. The page says "Example app is installed. It is on the home now."

**Say:**
- "This is how an app joins Digital Service. The team publishes a short description of their app at a standard address. An OEF admin registers that address."
- "The shell reads the description, checks it, and the app is in. No release of the shell, no change to its code."

**Click:** **Home**. Scroll to **Across the journey**: the **Example app** is there. Open it, then the lockup to go home.

**Say:** "And it opens signed in, like the others."

**Click:** **Manage apps**. On the Example app's row, **Mark as in design**. Then **Home**: the Example app is still listed, marked "In design", and can't be opened.

**Say:** "An admin decides what cities can open. In design means listed, not open yet."

**Click:** **Manage apps**. On the Example app's row, **Remove**, then **Remove app** in the dialog. The page says "Example app is removed." **Home**: it's gone.

## 5. View as a city user (2 minutes)

**Click:** **View as someone**. The page lists the people who have signed in. On **Elena Vidal**'s row, **View as**.

**Say:** "Support often needs to see what a city user sees. As an OEF admin I can view Digital Service as Elena, without her password. Read only, for 30 minutes, and every view is recorded."

**Show:** the home, now "Welcome, Elena", with a yellow banner: "You are viewing Digital Service as Elena Vidal". The **Manage apps** and **View as someone** buttons are gone: Elena isn't an admin.

**Click:** **Inventory**.

**Say:**
- "This is Elena's inventory, from Inventory's own database: 'Riverton 2025 inventory'. Mine was 'Riverton 2026'."
- "Everything is greyed out. The app itself refuses to save while I'm viewing as someone, so I can't change her data by mistake."

**Click:** the lockup to go home, then **Risk assessment**: Elena's "Riverton heat and flood risk".

**Click:** **Stop viewing** in the banner. You're back home as yourself, "Welcome, OEF", and the banner is gone.

## 6. Sign out everywhere (30 seconds)

**Click:** the avatar, then **Sign out**.

**Say:** "One sign-out ends the session in every app and at the identity service." Open http://localhost:3101 to show Inventory asks to sign in again.

## If someone asks

- **"Why separate apps and not one big application?"** Each team keeps its pace and its tools, and a problem in one app stays in that app. The shell is what makes them feel like one product. The trade-offs are in the ADR (`docs/adr/0001-how-apps-plug-into-the-shell.md`).
- **"Can apps appear inside the shell instead of opening on their own?"** Yes, later, app by app: the description already has a place for it. For now, opening on their own is simpler and safer, and it works in every browser.
- **"Can an admin change things while viewing as someone?"** No. Viewing as someone is read only, ends after 30 minutes, and each one is recorded with who, whom and when. Apps check it on their own server, not only in the page.
- **"Who can see which app?"** Today, everyone signed in sees every live app. Roles and permissions per city and programme come next (CC-1428).
- **"Where does the data go?"** Each app keeps its own data. Sharing it through the warehouse comes next (CC-1427).
- **"Is this the real name and address?"** No. The name isn't final, so it runs on this laptop only.

## If something goes wrong

- **A page is slow the first time:** development mode compiles pages on first visit. Run the warm-up (step 2 of "Before you start").
- **"Signing in didn't work":** the identity service restarted. Sign in again.
- **The example app is already on the home, or the banner is still there:** `./scripts/dev.sh reset-demo`, then reload.
- **Elena isn't in the "View as someone" list:** `./scripts/dev.sh reset-demo` adds her.
- **Nothing starts:** Docker isn't running, or a port is taken. `dev.sh` says which.
