# Demo script: App Shell v0 (5 minutes)

For the team review (Monday 21 December) and the C40 / GCoM demo (Tuesday 22 December).

## Before you start (10 minutes ahead)

1. `./scripts/dev.sh` and wait for "Digital Service is running". Keep the terminal: it shows the two test users and their passwords.
2. `./scripts/dev.sh reset-demo`, so the example app isn't registered yet.
3. Open a **private browser window** (no one signed in), Chrome, at http://localhost:3000. Zoom so the top bar is readable on the projector.
4. Sign in once beforehand as **OEF admin**, open Inventory once, then sign out. The first page of each app compiles on first visit in development; this warms them up.
5. Have the example app's address ready to type: `http://localhost:3103`.

[confirm] Which account to use on Tuesday: the OEF admin all the way through (simplest), or Elena Vidal (city user) for steps 1 to 3 and the admin for step 4.

## 1. One sign-in (1 minute)

**Click:** the landing page, then **Sign in**. Enter the OEF admin's email and password.

**Say:**
- "This is the front door of Digital Service. Everything on it comes from the Prototype Lab: the words, the fields of the journey, the apps."
- "Signing in happens once, at the identity service: the same one CityCatalyst's sign-in grew into. Every app trusts it."

## 2. The home: all of Digital Service (1 minute)

**Show:** the home. Point at the fields: Plan, Implement, Monitor, Report, Across the journey. Then open the **nine-square menu** at the top right.

**Say:**
- "Every app of Digital Service, by step of the journey. Two are live today, Inventory and Risk assessment; the others are in design, and they say so."
- "The list isn't written into the page. It comes from the App Registry, which is what lets us add apps without releasing the shell."

## 3. Open an app, already signed in (1 minute)

**Click:** **Inventory**.

**Say:**
- "I didn't sign in again. Inventory is a separate application, with its own database and its own release, built by its own team. It picked up my session by itself."
- "Same top bar, same design system: it says where I am, 'Inventory, part of Digital Service'."

**Click:** type a name in **Inventory name** (for example "Riverton 2026"), **Save**, then reload the page.

**Say:** "Saved in Inventory's own database, and read back."

**Click:** the lockup at the top left ("Inventory, part of Digital Service") to go home. Open **Risk assessment** from the home.

**Say:** "Back home in one click. Risk assessment: another team's app, same session, same frame."

## 4. Install a new app, live (1.5 minutes)

**Click:** home, **Manage apps**. Type `http://localhost:3103` in **Address of the app**, then **Register app**.

**Say:**
- "This is how an app joins Digital Service. The team publishes a short description of their app at a standard address. An OEF admin registers that address."
- "The shell reads the description, checks it, and the app is in. No release of the shell, no change to its code."

**Click:** **Home**. Scroll to **Across the journey**: the **Example app** is there. Open it.

**Say:** "And it opens signed in, like the others."

## 5. Sign out everywhere (30 seconds)

**Click:** the avatar, then **Sign out**.

**Say:** "One sign-out ends the session in every app and at the identity service." Open http://localhost:3101 to show Inventory asks to sign in again.

## If someone asks

- **"Why separate apps and not one big application?"** Each team keeps its pace and its tools, and a problem in one app stays in that app. The shell is what makes them feel like one product. The trade-offs are in the ADR (`docs/adr/0001-how-apps-plug-into-the-shell.md`).
- **"Can apps appear inside the shell instead of opening on their own?"** Yes, later, app by app: the description already has a place for it. For now, opening on their own is simpler and safer, and it works in every browser.
- **"Who can see which app?"** Today, everyone signed in sees every live app. Roles and permissions per city and programme come next (CC-1428).
- **"Where does the data go?"** Each app keeps its own data. Sharing it through the warehouse comes next (CC-1427).
- **"Is this the real name and address?"** No. The name isn't final, so it runs on this laptop only.

## If something goes wrong

- **A page is slow the first time:** development mode compiles pages on first visit. Wait, or warm them up before (step 4 above).
- **"Signing in didn't work":** the identity service restarted. Sign in again.
- **The example app is already on the home:** `./scripts/dev.sh reset-demo`, then reload.
- **Nothing starts:** Docker isn't running, or a port is taken. `dev.sh` says which.
