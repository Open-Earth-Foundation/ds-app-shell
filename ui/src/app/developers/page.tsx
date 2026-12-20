import type { Metadata } from "next";
import landing from "../page.module.css";
import { PublicHeader } from "../PublicHeader";
import styles from "./developers.module.css";

export const metadata: Metadata = { title: "For app teams" };

// The technical rules for an app in Digital Service, in short. The details
// are in the repository: README.md, packages/app-sdk and schemas/.

const MANIFEST = `{
  "manifestVersion": "0",
  "id": "dummy",
  "name": "Dummy app",
  "tagline": "An example app with example data, to show how apps work in Digital Service",
  "stage": "Other",
  "status": "live",
  "entryUrl": "http://localhost:3101/",
  "auth": { "oidcClientId": "dummy-app", "requiredPermission": "view-app" },
  "healthUrl": "http://localhost:3101/api/health",
  "records": {
    "snapshotsUrl": "http://localhost:3101/api/records/snapshots",
    "contract": "dummy-to-warehouse"
  }
}`;

const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Sign in with Digital Service",
    body: (
      <>
        <p>
          The app is an OpenID Connect client of the Digital Service identity service. People sign in once and use every
          app; no app has passwords of its own. The App SDK (<code>packages/app-sdk</code>) does the sign-in, the silent
          sign-in when someone comes from the home, and the sign-out with the rest of Digital Service.
        </p>
        <p>An OEF admin registers the app’s OAuth client in the identity service.</p>
      </>
    ),
  },
  {
    title: "Say who the app is",
    body: (
      <>
        <p>
          The app serves a manifest at <code>/.well-known/ds-app.json</code>. The schema is{" "}
          <code>schemas/app-manifest/v0/ds-app.schema.json</code>; the SDK’s <code>defineDsApp</code> writes it. The step
          of the journey is the app’s proposal: the OEF admin chooses when registering it.
        </p>
        <pre className={styles.code}>
          <code>{MANIFEST}</code>
        </pre>
      </>
    ),
  },
  {
    title: "Look like Digital Service",
    body: (
      <p>
        The SDK’s top bar goes at the top of every page: the app’s name, the apps menu with the way back to the home, light
        or dark, and who is signed in. Pages use GDS, the design system, for everything else.
      </p>
    ),
  },
  {
    title: "Keep its own data",
    body: (
      <p>
        Each app has its own database, and no other app reads it. When an OEF admin views Digital Service as someone, the
        app shows that person’s data, read only; the SDK’s <code>getViewer()</code> says when.
      </p>
    ),
  },
  {
    title: "Hand data to the data warehouse, if others need it",
    body: (
      <p>
        A contract, in the data architecture’s format, lists each value and the query that works it out. When the data is
        final (an inventory made Ready to Report, say), the app writes a snapshot of those values. The warehouse reads
        the snapshots from the app’s API with a key, never from its database. The Dummy app shows the whole path.
      </p>
    ),
  },
  {
    title: "Get registered",
    body: (
      <p>
        An OEF admin registers the app by its address on Manage apps. Digital Service reads the manifest, checks it, and
        the app is on everyone’s home, under the step the admin chose.
      </p>
    ),
  },
];

export default function Developers() {
  return (
    <div className={landing.landing}>
      <PublicHeader />
      <main id="main" className={styles.page}>
        <div className={styles.head}>
          <p className="kicker">For app teams</p>
          <h1>Build an app for Digital Service</h1>
          <p>
            Every app in Digital Service is its own web app, with its own address and its own database. People reach it
            from their Digital Service home and sign in once. To start, copy the app template:
          </p>
          <pre className={styles.code}>
            <code>node scripts/new-app.mjs examples/my-app --id my-app --name &quot;My app&quot; --tagline &quot;What it does&quot; --port 3104</code>
          </pre>
        </div>
        <ol className={styles.steps}>
          {STEPS.map((step, index) => (
            <li key={step.title} className={styles.step}>
              <h2>
                <span className={styles.number}>{String(index + 1).padStart(2, "0")}</span> {step.title}
              </h2>
              {step.body}
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
