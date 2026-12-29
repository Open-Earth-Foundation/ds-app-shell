import { DsTopBar } from "@open-earth-foundation/ds-app-sdk/react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Alert, Badge, Button } from "@/components/gds";
import { PublicFrame } from "../PublicFrame";
import { CodeBlock, Status } from "./CodeBlock";
import styles from "./developers.module.css";
import { DocsNav, type NavItem } from "./DocsNav";
import { Endpoint } from "./Endpoint";
import { ManifestExplorer } from "./ManifestExplorer";
import { FIELDS, REQUIRED_LABEL } from "./manifest-fields";
import * as code from "./samples";
import { Sequence } from "./Sequence";

export const metadata: Metadata = {
  title: "For app teams",
  description:
    "How to build an app for Digital Service: sign-in, the manifest, the look, your own data, the data warehouse and the App Registry API. And how an app that already exists joins.",
};

// For app teams: how to build an app for Digital Service, as an API reference.
// Every fact here is true of this repository today, or labelled Proposed
// (ADR 0002, 0003 and 0004). Sources: README.md, packages/app-sdk, schemas/,
// docs/adr, api/src/registry, examples/, services/records. The code and
// payloads are in samples.ts; the manifest's fields in manifest-fields.ts.

const NAV: NavItem[] = [
  { id: "overview", label: "Overview" },
  { id: "quick-start", label: "Quick start" },
  { id: "sign-in", label: "Sign in with Digital Service" },
  { id: "manifest", label: "The manifest" },
  { id: "look", label: "Look like Digital Service" },
  { id: "own-data", label: "Keep your own data" },
  { id: "warehouse", label: "Hand data to the warehouse", proposed: true },
  {
    id: "registry-api",
    label: "App Registry API",
    children: [
      { id: "get-apps", label: "/apps", method: "GET" },
      { id: "get-app", label: "/apps/{id}", method: "GET" },
      { id: "get-me", label: "/me", method: "GET" },
      { id: "post-apps", label: "/apps", method: "POST" },
      { id: "patch-app", label: "/apps/{id}", method: "PATCH" },
      { id: "delete-app", label: "/apps/{id}", method: "DELETE" },
    ],
  },
  { id: "get-registered", label: "Get registered" },
  { id: "checklist", label: "Checklist" },
  { id: "existing-apps", label: "Already have an app?", proposed: true },
];

const SHELL_API = "http://localhost:3001";
const ADMIN_ONLY = "An admin in the Digital Service Tech Team, from the shell. Not while viewing as someone.";
const ADMIN_ERRORS = [
  { status: 401, when: "No token, or one the API doesn’t accept." },
  { status: 403, when: "The token isn’t from the shell (an app’s token can only read), or the person isn’t an admin." },
];

export default function Developers() {
  return (
    <PublicFrame paneClassName={styles.main}>
      <Hero />
      <div className={styles.docs}>
        <DocsNav items={NAV} />
        <div className={styles.content}>
          <Overview />
          <QuickStart />
          <SignIn />
          <Manifest />
          <Look />
          <OwnData />
          <Warehouse />
          <RegistryApi />
          <GetRegistered />
          <Checklist />
          <ExistingApps />
        </div>
      </div>
    </PublicFrame>
  );
}

function Section({
  id,
  title,
  proposed,
  children,
}: {
  id: string;
  title: string;
  proposed?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-heading`} tabIndex={-1}>
      <h2 id={`${id}-heading`} className={styles.sectionTitle}>
        {title}
        {proposed ? <Badge kind="warning">Proposed</Badge> : null}
      </h2>
      {children}
    </section>
  );
}

function Hero() {
  return (
    <div className={styles.hero}>
      <div className={styles.heroText}>
        <p className="kicker">For app teams</p>
        <h1>Build an app for Digital Service</h1>
        <p className={styles.lead}>
          Every app in Digital Service is its own web app, built by its own team. Digital Service gives it one sign-in, one
          look and a place on everyone’s home. This guide shows each piece, with the requests, payloads and code that make
          it work.
        </p>
        <div className={styles.heroLinks}>
          <Button nativeButton={false} render={<a href="/developers/apps" className="button-link" role="link" />}>
            Register your app
          </Button>
          <Button nativeButton={false} variant="secondary" render={<a href="#quick-start" className="button-link" role="link" />}>
            Start with the template
          </Button>
          <Button nativeButton={false} variant="secondary" render={<a href="#manifest" className="button-link" role="link" />}>
            See the manifest
          </Button>
        </div>
        <ul className={styles.heroFacts}>
          <li>
            <b>Sign in</b>
            <span>OpenID Connect, code flow with PKCE</span>
          </li>
          <li>
            <b>Manifest</b>
            <span>ds-app.json, schema v0</span>
          </li>
          <li>
            <b>Template</b>
            <span>Next.js 16, GDS and the App SDK</span>
          </li>
        </ul>
      </div>
      <div className={styles.heroCode}>
        <CodeBlock title="Make an app in one command" lang="bash" code={code.HERO_TERMINAL} copy={code.HERO_TERMINAL_COPY} />
      </div>
    </div>
  );
}

const RULES: { id: string; title: string; text: string; proposed?: boolean }[] = [
  {
    id: "sign-in",
    title: "Sign in with Digital Service",
    text: "One account for every app. No app asks for a password of its own.",
  },
  {
    id: "manifest",
    title: "Serve a manifest",
    text: "ds-app.json says who the app is, where it starts and how it signs in.",
  },
  {
    id: "look",
    title: "Look like Digital Service",
    text: "The Digital Service frame and top bar, and GDS 1.0, the design system.",
  },
  {
    id: "own-data",
    title: "Keep your own data",
    text: "Your app owns its database. No other app reads it.",
  },
  {
    id: "warehouse",
    title: "Hand data on through a contract",
    text: "What other apps need goes to the data warehouse, as a contract says.",
    proposed: true,
  },
  {
    id: "get-registered",
    title: "Get registered",
    text: "Register your app’s sign-in yourself, try it, then put it on the home.",
  },
];

function Overview() {
  return (
    <Section id="overview" title="Overview">
      <div className={styles.prose}>
        <p>
          An app in Digital Service is a web app with its own repository, stack, database and deploys. People open it from
          their Digital Service home, or from the apps menu in the top bar. They sign in once, and every app knows who they
          are.
        </p>
        <p>
          The home links to your app; nothing is embedded. Your app draws the Digital Service top bar, so going from one
          app to another feels like one service.
        </p>
        <p>
          This guide is for a new app. If your app already exists, with its own sign-in and its own users, you don’t have
          to rebuild it: see <a href="#existing-apps">Already have an app?</a>
        </p>
      </div>
      <h3>The rules every app follows</h3>
      <ol className={styles.rules}>
        {RULES.map((rule, index) => (
          <li key={rule.id}>
            <a className={styles.rule} href={`#${rule.id}`}>
              <span className={styles.ruleNumber} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <b>
                {rule.title}
                {rule.proposed ? (
                  <>
                    {" "}
                    <Badge kind="warning">Proposed</Badge>
                  </>
                ) : null}
              </b>
              <span>{rule.text}</span>
            </a>
          </li>
        ))}
      </ol>
      <h3>Local addresses</h3>
      <div className={styles.prose}>
        <p>
          The domain isn’t decided yet, so every address on this page is local. In this repository,{" "}
          <code>./scripts/dev.sh</code> starts all of it.
        </p>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Service</th>
              <th scope="col">Address</th>
              <th scope="col">What it is</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Shell", "http://localhost:3000", "The landing page, the home, the apps menu, Manage apps"],
              ["Shell API", "http://localhost:3001", "The App Registry and GET /me"],
              ["Identity service", "http://localhost:4000", "Sign in with Digital Service (OpenID Connect)"],
              ["Dummy app", "http://localhost:3101", "An example app that does everything on this page"],
              ["Records service", "http://localhost:3200", "A local stand-in for the data warehouse’s records service"],
              ["Your app", "http://localhost:3104", "The app made in Quick start"],
            ].map(([service, address, what]) => (
              <tr key={service}>
                <th scope="row">{service}</th>
                <td>
                  <code>{address}</code>
                </td>
                <td>{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

const OPTIONS: [string, string, ReactNode][] = [
  ["<folder>", "required", "Where the new app goes, such as examples/my-app."],
  ["--id", "required", "The manifest’s id: lower-case letters, digits and dashes, 2 to 40 characters."],
  ["--name", "required", "The manifest’s name."],
  ["--tagline", "required", "The manifest’s tagline."],
  ["--stage", "Across the journey", "The step you propose: Plan, Implement, Monitor, Report, Across the journey or Other."],
  ["--workstream", "App Shell", "The manifest’s workstream."],
  ["--squad", "App Shell", "The manifest’s ownerSquad."],
  ["--icon", "file", "The manifest’s icon."],
  ["--port", "3100", "The port the app runs on, and so its address."],
  ["--client", "the folder’s name", "The OAuth client id (DS_OIDC_CLIENT_ID)."],
  ["--record", "Note", "What the template’s one saved record is called on its page."],
  ["--force", "off", "Overwrite the folder if it exists."],
];

function QuickStart() {
  return (
    <Section id="quick-start" title="Quick start">
      <div className={styles.prose}>
        <p>
          Copy the app template. One command makes a working app, with sign-in, the top bar, the manifest and a health
          check already in place. Run it from the root of this repository.
        </p>
      </div>
      <CodeBlock title="Make an app from the template" lang="bash" code={code.NEW_APP} />
      <details className={styles.details}>
        <summary>Every option of the command</summary>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Option</th>
                <th scope="col">Default</th>
                <th scope="col">What it sets</th>
              </tr>
            </thead>
            <tbody>
              {OPTIONS.map(([option, fallback, what]) => (
                <tr key={option}>
                  <th scope="row">
                    <code>{option}</code>
                  </th>
                  <td>{fallback}</td>
                  <td>{what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <h3>Then</h3>
      <ol className={styles.steps}>
        <li>
          <b>Get an OAuth client.</b> Sign in and open <a href="/developers/apps">Your apps</a>: register the app with its
          address and you get its client ID and secret at once. Put them in <code>.env.local</code> and pass the client ID
          to the command as <code>--client</code>. See <a href="#get-registered">Get registered</a>.
        </li>
        <li>
          <b>Give the app a database.</b> Locally, copy a <code>*-db</code> service in <code>docker-compose.yml</code>. The
          template’s migrations run when the app starts.
        </li>
        <li>
          <b>
            Fill in <code>.env.local</code>.
          </b>{" "}
          The command already wrote the port, the client id, a cookie prefix and the database address into{" "}
          <code>env.example</code>. Copy it and add the two secrets.
          <CodeBlock title=".env.local" lang="env" code={code.ENV_LOCAL} />
        </li>
        <li>
          <b>Run it, and check what it serves.</b>
          <CodeBlock title="Terminal" lang="bash" code={code.RUN_AND_CHECK} />
        </li>
      </ol>
      <h3>What the template gives you</h3>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Piece</th>
              <th scope="col">Where</th>
            </tr>
          </thead>
          <tbody>
            {[
              [
                "Sign in with Digital Service: silent sign-in, refresh, sign-out through the shell",
                ["src/lib/ds.ts", "src/proxy.ts", "src/app/auth/[action]/route.ts"],
              ],
              ["The Digital Service top bar, with the way home and the apps menu", ["src/app/layout.tsx"]],
              ["The manifest", ["src/ds-app.ts", "src/app/.well-known/ds-app.json/route.ts"]],
              ["A health check", ["src/app/api/health/route.ts"]],
              ["Its own data: one table, one record per person", ["migrations/", "src/lib/db.ts"]],
            ].map(([piece, files]) => (
              <tr key={piece as string}>
                <th scope="row">{piece}</th>
                <td>
                  {(files as string[]).map((file) => (
                    <code key={file} className={styles.fileName}>
                      {file}
                    </code>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>
        The template is Next.js 16 with React 19, GDS and the App SDK. Another stack needs a small adapter for the SDK, or
        its own OpenID Connect client: the flow is standard, and <a href="#oidc-discovery">the requests are below</a>. A
        team with its own repository copies <code>examples/app-template</code> into it.
      </p>
    </Section>
  );
}

function SignIn() {
  return (
    <Section id="sign-in" title="Sign in with Digital Service">
      <div className={styles.prose}>
        <p>
          People have one Digital Service account. They sign in once, on the shell or in any app, and every other app picks
          up the session without asking again. No app has passwords of its own.
        </p>
        <p>
          Your app is an OpenID Connect client of OpenEarth Identity, the identity service behind Digital Service: the
          authorization code flow, with PKCE (S256), state and nonce. The App SDK does all of it for a Next.js app.
        </p>
      </div>
      <dl className={styles.facts}>
        <div>
          <dt>Your client</dt>
          <dd>
            One per app, confidential. An app you register asks people for permission to sign them in; an app the
            Digital Service Tech Team registers is first-party, with no consent screen.
          </dd>
        </div>
        <div>
          <dt>Registered by</dt>
          <dd>
            You, in <a href="/developers/apps">Your apps</a>: the secret is shown once. Or the Digital Service Tech Team,
            whose secrets travel through 1Password, never by email or chat.
          </dd>
        </div>
        <div>
          <dt>Redirect URIs</dt>
          <dd>
            <code>http://localhost:3104/auth/callback</code>, and <code>http://localhost:3104/</code> where sign-out lands.
          </dd>
        </div>
        <div>
          <dt>Scopes</dt>
          <dd>
            <code>openid read</code>, the SDK’s default.
          </dd>
        </div>
        <div>
          <dt>Client authentication</dt>
          <dd>
            <code>client_secret_basic</code>. A public client, with no secret, works too.
          </dd>
        </div>
        <div>
          <dt>Where tokens live</dt>
          <dd>
            On your server only. The browser holds one encrypted, HttpOnly cookie per app. The SDK refreshes the access
            token before it expires, and refresh tokens rotate.
          </dd>
        </div>
      </dl>

      <h3>Silent sign-in, step by step</h3>
      <div className={styles.prose}>
        <p>Someone signed in on the shell opens your app from their home. They land in it signed in, without seeing a page.</p>
      </div>
      <Sequence
        caption="Opening your app with a Digital Service session"
        actors={["Browser", "Your app :3104", "Identity service :4000"]}
        steps={[
          { from: 0, to: 1, label: <><code>GET /</code>, with no session cookie yet</> },
          {
            from: 1,
            to: 0,
            reply: true,
            label: <>Redirect to the identity service, with <code>prompt=none</code>, PKCE, state and nonce</>,
          },
          { from: 0, to: 2, label: <><code>GET /oauth/authorize/?…&amp;prompt=none</code></> },
          {
            from: 2,
            to: 0,
            reply: true,
            label: <>Session found: redirect to <code>/auth/callback?code=…</code>. No page is shown</>,
          },
          { from: 0, to: 1, label: <><code>GET /auth/callback?code=…&amp;state=…</code></> },
          { from: 1, to: 2, label: <><code>POST /oauth/token/</code>: the code, the PKCE verifier, your client secret</> },
          { from: 2, to: 1, reply: true, label: <>ID token, access token, refresh token</> },
          { from: 1, to: 0, reply: true, label: <>An encrypted session cookie, and back to the page</> },
        ]}
      />
      <p className={styles.note}>
        No Digital Service session? The identity service answers <code>error=login_required</code>. Your app shows its own
        “Sign in” button, and doesn’t try silently again for a minute.
      </p>

      <h3>With the App SDK</h3>
      <div className={styles.prose}>
        <p>Three small files. The template has them already.</p>
      </div>
      <CodeBlock title="Next.js" lang="ts" code={code.SDK_WIRING} />

      <h3>On the wire</h3>
      <div className={styles.prose}>
        <p>
          For a stack without the SDK. Everything starts from the discovery document. Tokens and claims, refresh,
          sign-out and errors are in <a href="http://localhost:4000/developers/">OpenEarth Identity’s developer docs</a>.
        </p>
      </div>
      <div className={styles.endpoints}>
        <Endpoint
          id="oidc-discovery"
          label="Discovery document"
          method="GET"
          path="/.well-known/openid-configuration"
          base="http://localhost:4000"
          who="Anyone."
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.DISCOVERY_REQUEST} />
              <CodeBlock title="Response, trimmed" badge={<Status code={200} />} lang="json" code={code.DISCOVERY_RESPONSE} />
            </>
          }
        >
          <p>Where every other address of the identity service is, and what it supports.</p>
        </Endpoint>
        <Endpoint
          id="oidc-authorize"
          label="Authorization request"
          method="GET"
          path="/oauth/authorize/"
          base="http://localhost:4000"
          who="The person’s browser, sent there by your app."
          paramsTitle="Query"
          params={[
            { name: "response_type", type: "string", required: true, description: <code>code</code> },
            { name: "client_id", type: "string", required: true, description: "Your client id." },
            {
              name: "redirect_uri",
              type: "string",
              required: true,
              description: <code>http://localhost:3104/auth/callback</code>,
            },
            { name: "scope", type: "string", required: true, description: <code>openid read</code> },
            {
              name: "code_challenge",
              type: "string",
              required: true,
              description: "The BASE64URL of the SHA-256 of a random code_verifier that your server keeps.",
            },
            { name: "code_challenge_method", type: "string", required: true, description: <code>S256</code> },
            { name: "state", type: "string", required: true, description: "Random. Check it on the way back." },
            { name: "nonce", type: "string", required: true, description: "Random. Check it in the ID token." },
            {
              name: "prompt",
              type: "string",
              description: (
                <>
                  <code>none</code> for silent sign-in: no page is shown, and with no session the answer is{" "}
                  <code>error=login_required</code>.
                </>
              ),
            },
          ]}
          examples={
            <>
              <CodeBlock title="Request: one parameter a line, not encoded" lang="http" code={code.AUTHORIZE_REQUEST} />
              <CodeBlock title="Back at your app: signed in, or not" lang="http" code={code.AUTHORIZE_CALLBACK} />
            </>
          }
        >
          <p>
            Your app sends the browser here. The identity service signs the person in, or finds their session, and sends
            the browser back to your callback with a code.
          </p>
        </Endpoint>
        <Endpoint
          id="oidc-token"
          label="Token request"
          method="POST"
          path="/oauth/token/"
          base="http://localhost:4000"
          who="Your app’s server, with its client id and secret (HTTP Basic)."
          paramsTitle="Form body"
          params={[
            {
              name: "grant_type",
              type: "string",
              required: true,
              description: (
                <>
                  <code>authorization_code</code>, or <code>refresh_token</code> to refresh. Refresh tokens rotate: keep the
                  new one.
                </>
              ),
            },
            { name: "code", type: "string", required: true, description: "The code from the callback." },
            {
              name: "redirect_uri",
              type: "string",
              required: true,
              description: "The same as in the authorization request.",
            },
            { name: "code_verifier", type: "string", required: true, description: "The PKCE verifier your server kept." },
          ]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.TOKEN_REQUEST} />
              <CodeBlock title="Response, its shape" badge={<Status code={200} />} lang="json" code={code.TOKEN_RESPONSE} />
            </>
          }
        >
          <p>
            Swap the code for tokens. Check the ID token’s signature (RS256, keys at <code>jwks_uri</code>), its issuer,
            audience and nonce. Its claims say who the person is: <code>sub</code>, <code>email</code> and{" "}
            <code>name</code>.
          </p>
        </Endpoint>
      </div>

      <h3>Sign out of everything</h3>
      <ol className={styles.steps}>
        <li>
          “Sign out” in your top bar posts to your app’s <code>/auth/logout</code>. Your app clears its cookie and sends the
          browser to the shell’s <code>/auth/logout</code>.
        </li>
        <li>
          The shell loads every registered app’s <code>frontchannelLogoutUrl</code> in a hidden frame. Each app clears its
          own cookie.
        </li>
        <li>
          The shell sends the browser to the identity service’s end-session address, with the ID token from the person’s
          sign-in as <code>id_token_hint</code>. The Digital Service session ends, and the person lands on the start page.
          Without that hint, OpenEarth Identity asks the person whether they want to sign out first, since anyone can link
          to that address.
        </li>
      </ol>
      <p className={styles.note}>
        Hidden frames only clear an app’s cookie while the shell and the app are on the same site. Across domains, an
        app’s own session lasts until it expires (8 hours) or its refresh fails.
      </p>
    </Section>
  );
}

function Manifest() {
  return (
    <Section id="manifest" title="The manifest">
      <div className={styles.prose}>
        <p>
          Every app serves <code>ds-app.json</code> at <code>/.well-known/ds-app.json</code>. It says who the app is,
          where the home lists it, where it starts and how it signs in. The shell reads it when your app is registered,
          and checks it against the JSON Schema, version 0.
        </p>
        <p>
          You write a few fields in <code>src/ds-app.ts</code>. The SDK’s <code>defineDsApp</code> adds the addresses from
          your app’s own address, so they follow each environment. Pick any field below to see what it means.
        </p>
      </div>
      <ManifestExplorer />
      <h3>What you write</h3>
      <CodeBlock title="src/ds-app.ts" lang="ts" code={code.MANIFEST_TS} />
      <h3>Every field</h3>
      <div className={styles.tableWrap}>
        <table className={`${styles.table} ${styles.fieldTable}`}>
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Allowed</th>
              <th scope="col">What it means</th>
            </tr>
          </thead>
          <tbody>
            {FIELDS.map((field) => (
              <tr key={field.path}>
                <th scope="row">
                  <code>{field.path}</code>
                  <span className={styles.fieldBadges}>
                    <Badge kind={field.required === "no" ? "neutral" : field.required === "yes" ? "info" : "warning"}>
                      {REQUIRED_LABEL[field.required]}
                    </Badge>
                    {field.proposed ? <Badge kind="warning">Proposed</Badge> : null}
                  </span>
                </th>
                <td>{field.allowed}</td>
                <td>
                  {field.meaning}
                  {field.how ? <span className={styles.fieldHow}> {field.how}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>What the shell checks</h3>
      <ul className={styles.list}>
        <li>
          The manifest passes the schema. Unknown fields are refused; fields that start with <code>x-</code> are allowed.
        </li>
        <li>
          <code>entryUrl</code> is there when <code>status</code> is <code>live</code>.
        </li>
        <li>
          The <code>id</code> is new. A second app with the same id is refused.
        </li>
        <li>
          The shell fetches the manifest itself: only from allowed addresses, with no redirects, within 5 seconds, and up
          to 64 KB.
        </li>
        <li>It reads the manifest once, when the app is registered, and doesn’t read it again.</li>
      </ul>
      <p className={styles.note}>
        Schema v0 can still change. A change that existing manifests still pass, such as a
        new optional field, stays in v0. A change that would refuse an existing manifest becomes v1, in a new folder, and
        the shell then accepts both while apps move over. The schema is{" "}
        <code>schemas/app-manifest/v0/ds-app.schema.json</code>.
      </p>
    </Section>
  );
}

function Look() {
  return (
    <Section id="look" title="Look like Digital Service">
      <div className={styles.prose}>
        <p>
          Every app wears the same top bar and uses GDS, the Digital Service design system. Going from one app to the next
          should never feel like leaving Digital Service.
        </p>
      </div>
      <figure className={styles.preview}>
        <div className={styles.browser}>
          <div className={styles.browserBar} aria-hidden="true">
            <span className={styles.browserDots}>
              <i />
              <i />
              <i />
            </span>
            <span className={styles.browserAddress}>http://localhost:3104/</span>
          </div>
          {/* The SDK's own top bar, for looking at only: inert, so nothing in it can be clicked or focused. */}
          <div className={styles.browserPage} inert>
            <DsTopBar
              current={{ id: "my-app", name: "My app", icon: "flag" }}
              homeUrl="/home"
              apps={[]}
              user={{ name: "Your name", email: null }}
            />
            <div className={styles.browserBody} aria-hidden="true">
              <span className={styles.ghostTitle} />
              <span className={styles.ghostLine} />
              <span className={styles.ghostLineShort} />
              <span className={styles.ghostCards}>
                <i />
                <i />
                <i />
              </span>
            </div>
          </div>
        </div>
        <figcaption className={styles.previewCaption}>
          The App SDK’s top bar, as it looks in “My app”. A picture only: in your app, every part of it works.
        </figcaption>
      </figure>
      <ul className={styles.parts}>
        <li>
          <b>Your app’s name and icon</b>, with “part of Digital Service”. They lead to your app’s start page.
        </li>
        <li>
          <b>The person’s name and initials</b>, with Sign out, which signs them out of every app.
        </li>
        <li>
          <b>The apps menu</b>, the nine squares: every Digital Service app, and Back to your home.
        </li>
        <li>
          <b>Viewing as</b>: a banner with Stop viewing, while an admin views Digital Service as someone.
        </li>
      </ul>
      <CodeBlock title="src/app/layout.tsx" lang="ts" code={code.LAYOUT_TSX} />
      <h3>The rules</h3>
      <ul className={styles.list}>
        <li>
          <b>GDS for everything.</b> GDS components, and GDS tokens for every colour, space and type size. No colours of
          your own.
        </li>
        <li>
          <b>DsFrame around every page.</b> It is GDS 1.0’s page: the Digital Service ground, the top bar, the content
          pane, which is the page’s <code>&lt;main id=&quot;main&quot;&gt;</code>, and the footer. Your pages render
          their content only, with no <code>&lt;main&gt;</code> of their own.
        </li>
        <li>
          <b>Icons</b> come from the shared set in the SDK, until GDS ships icons.
        </li>
      </ul>
      <p className={styles.note}>
        GDS 1.0 is on GitHub Packages, private to the Open Earth Foundation organisation. Installing it needs a GitHub
        token that can read packages: <code>gh auth refresh -h github.com -s read:packages</code>.
      </p>
    </Section>
  );
}

function OwnData() {
  return (
    <Section id="own-data" title="Keep your own data">
      <div className={styles.prose}>
        <p>
          Your app owns its database. No other app reads it, and your app reads no other app’s. Locally, each app gets its
          own Postgres in <code>docker-compose.yml</code>.
        </p>
        <p>
          Key your rows by the person’s Digital Service user id, <code>sub</code>. It is the same in every app.
        </p>
      </div>
      <CodeBlock title="One table, one record per person" lang="sql" code={code.OWN_TABLE} />
      <h3>When an admin views as someone</h3>
      <div className={styles.prose}>
        <p>
          An admin in the Digital Service Tech Team can see Digital Service as another person sees it: read only, for 30
          minutes, and each view is recorded. Your app finds out with <code>getViewer()</code>, which asks the shell API’s{" "}
          <a href="#get-me">
            <code>GET /me</code>
          </a>
          .
        </p>
      </div>
      <CodeBlock title="Show their data, save nothing" lang="ts" code={code.VIEWER_TS} />
      <ul className={styles.list}>
        <li>
          Show <code>viewer.user</code>’s data.
        </li>
        <li>
          While <code>viewer.readOnly</code> is true, refuse every change on your server, not only in the page.
        </li>
        <li>
          Pass <code>user</code> and <code>actor</code> to <code>DsTopBar</code>: it shows the banner and Stop viewing.
        </li>
        <li>
          If the shell can’t be reached, <code>getViewer()</code> falls back to the signed-in person.
        </li>
      </ul>
      <p className={styles.note}>Roles and permissions come later. Today every signed-in person can open every live app.</p>
    </Section>
  );
}

function Warehouse() {
  return (
    <Section id="warehouse" title="Hand data to the warehouse" proposed>
      <Alert kind="warning" title="Proposed, not decided">
        This is ADR 0002, for the team to decide. It runs end to end on a laptop: the Dummy app, a local stand-in for the
        records service, and a local warehouse database.
      </Alert>
      <div className={styles.prose}>
        <p>
          When other apps need your data, hand it to the data warehouse.
          The warehouse reads it from your app’s API, never from your database. A contract says exactly which values it
          gets.
        </p>
      </div>
      <ol className={styles.flow} aria-label="The path of the data">
        <li>
          <b>Your tables</b>
          <span>In your own database</span>
        </li>
        <li>
          <b>A snapshot</b>
          <span>The contract’s values, when data is final</span>
        </li>
        <li>
          <b>Your API</b>
          <span>
            <code className={styles.flowPath}>
              /api/<wbr />
              records/<wbr />
              snapshots
            </code>
          </span>
        </li>
        <li>
          <b>The warehouse</b>
          <span>raw, staging, marts</span>
        </li>
        <li>
          <b>Apps read</b>
          <span>With the person’s own token</span>
        </li>
      </ol>

      <h3>1. Write a contract</h3>
      <div className={styles.prose}>
        <p>
          One YAML file per provider and consumer, <code>&lt;provider&gt;-to-&lt;consumer&gt;.yaml</code>, in the data
          architecture’s format. Each value has an id, a description, a rule, and an SQL query over one record as it stood
          when it became final.
        </p>
      </div>
      <CodeBlock title="contracts/dummy-to-warehouse.yaml" lang="yaml" code={code.CONTRACT_YAML} />

      <h3>2. Write a snapshot when data is final</h3>
      <div className={styles.prose}>
        <p>
          When an inventory is made Ready to Report, lock it. In the same database transaction, run the contract’s queries
          and store the values as a snapshot. This is an outbox: nothing is lost if the warehouse is down. A final version
          never changes; a correction is a new version, with a new snapshot.
        </p>
      </div>
      <CodeBlock title="The snapshot table" lang="sql" code={code.OUTBOX_SQL} />

      <h3>3. Serve the snapshots</h3>
      <div className={styles.endpoints}>
        <Endpoint
          id="records-snapshots"
          label="Your app serves it; the warehouse calls it"
          method="GET"
          path="/api/records/snapshots"
          base="http://localhost:3101"
          who="The data warehouse only, with your app’s records key."
          paramsTitle="Query"
          params={[{ name: "after", type: "integer", description: "The last seq the warehouse has. Default 0." }]}
          errors={[
            { status: 400, when: <><code>after</code> isn’t a whole number, 0 or more.</> },
            { status: 401, when: "No key, or the wrong one." },
          ]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.SNAPSHOTS_REQUEST} />
              <CodeBlock title="Response" badge={<Status code={200} />} lang="json" code={code.SNAPSHOTS_RESPONSE} />
              <CodeBlock title="Without the key" badge={<Status code={401} />} lang="json" code={code.SNAPSHOTS_401} />
            </>
          }
        >
          <p>
            Snapshots after <code>after</code>, oldest first, at most 100 at a time. <code>next</code> is the cursor for
            the next call; the warehouse calls again until <code>data</code> is empty. The example is the Dummy app’s, on
            port 3101.
          </p>
        </Endpoint>
      </div>

      <h3>4. Say where, in the manifest</h3>
      <CodeBlock title="src/ds-app.ts" lang="ts" code={code.RECORDS_PATH_TS} />

      <h3>5. Tell the warehouse something is new</h3>
      <div className={styles.endpoints}>
        <Endpoint
          id="records-loads"
          label="Records service, local stand-in"
          method="POST"
          path="/loads"
          base="http://localhost:3200"
          who="Your app’s server, with its records key."
          params={[{ name: "app", type: "string", required: true, description: "Your app’s id." }]}
          errors={[{ status: 401, when: "An unknown app, or the wrong key." }]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.LOADS_REQUEST} />
              <CodeBlock title="Response" badge={<Status code={200} />} lang="json" code={code.LOADS_RESPONSE} />
            </>
          }
        >
          <p>
            Optional: it makes your data land within a second. The warehouse also looks for new snapshots every minute, so
            nothing is lost if this call fails.
          </p>
        </Endpoint>
      </div>

      <h3>6. Read it back</h3>
      <div className={styles.endpoints}>
        <Endpoint
          id="records-inventories"
          label="Records service, local stand-in"
          method="GET"
          path="/me/inventories"
          base="http://localhost:3200"
          who="A signed-in person’s access token."
          errors={[{ status: 401, when: "No token, or one the shell API doesn’t accept." }]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.INVENTORIES_REQUEST} />
              <CodeBlock title="Response" badge={<Status code={200} />} lang="json" code={code.INVENTORIES_RESPONSE} />
            </>
          }
        >
          <p>
            The person’s Ready to Report inventories, from the marts. Row-level security returns their own rows only, or
            those of the person an admin is viewing as. With your app’s own token, only the rows your app wrote; the
            shell’s token reads every app’s. Rows belong to a person for now: the identity service has no organisations
            yet.
          </p>
        </Endpoint>
      </div>

      <h3>The key</h3>
      <ul className={styles.list}>
        <li>
          Today: one shared secret per app, the same on both sides. Locally, <code>scripts/dev.sh</code> makes it.
        </li>
        <li>
          The warehouse sends it only to your app’s own address: <code>snapshotsUrl</code> must be on the same origin as{" "}
          <code>entryUrl</code>. It reads live apps only.
        </li>
        <li>Proposed: a token from the identity service instead (client credentials).</li>
      </ul>
    </Section>
  );
}

function RegistryApi() {
  return (
    <Section id="registry-api" title="App Registry API">
      <div className={styles.prose}>
        <p>
          The App Registry is the list of apps Digital Service shows. The shell API serves it. Reading it is public;
          changing it is for admins in the Digital Service Tech Team, from the shell.
        </p>
        <p>
          Your app only reads. The SDK’s <code>fetchDsCatalogue</code> fills the apps menu from <code>GET /apps</code>,
          and <code>getViewer()</code> calls <code>GET /me</code>. The shell’s Manage apps page does the writing.
        </p>
      </div>
      <dl className={styles.facts}>
        <div>
          <dt>Base address</dt>
          <dd>
            <code>{SHELL_API}</code>
          </dd>
        </div>
        <div>
          <dt>Authentication</dt>
          <dd>
            <code>Authorization: Bearer &lt;access token&gt;</code>, the person’s token from the identity service. The API
            checks its signature, issuer, audience and type (<code>at+jwt</code>).
          </dd>
        </div>
        <div>
          <dt>Answers</dt>
          <dd>
            JSON, with the result in <code>data</code>.
          </dd>
        </div>
        <div>
          <dt>Errors</dt>
          <dd>
            <code>{"{ message, error, statusCode }"}</code>. A refused manifest comes with <code>errors</code>, one line
            per problem.
          </dd>
        </div>
      </dl>
      <div className={styles.endpoints}>
        <Endpoint
          id="get-apps"
          label="List the apps"
          method="GET"
          path="/apps"
          base={SHELL_API}
          who="Anyone. No token."
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.LIST_REQUEST} />
              <CodeBlock title="Response: one app of ten, in full" badge={<Status code={200} />} lang="json" code={code.LIST_RESPONSE} />
            </>
          }
        >
          <p>
            Every app, in the home’s order. The landing page and every app’s menu show it. Names, taglines and addresses
            only: no secrets.
          </p>
        </Endpoint>
        <Endpoint
          id="get-app"
          label="One app"
          method="GET"
          path="/apps/{id}"
          base={SHELL_API}
          who="Anyone. No token."
          paramsTitle="Path"
          params={[{ name: "id", type: "string", required: true, description: "The app’s id, such as dummy." }]}
          errors={[
            { status: 400, when: "Not an app id." },
            { status: 404, when: "No app with that id." },
          ]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.GET_REQUEST} />
              <CodeBlock title="Response" badge={<Status code={200} />} lang="json" code={code.GET_RESPONSE} />
              <CodeBlock title="No such app" badge={<Status code={404} />} lang="json" code={code.GET_404} />
            </>
          }
        />
        <Endpoint
          id="get-me"
          label="Who is signed in"
          method="GET"
          path="/me"
          base={SHELL_API}
          who="A signed-in person’s access token: from the shell, or from a registered app."
          errors={[{ status: 401, when: "No token, or one the API doesn’t accept." }]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.ME_REQUEST} />
              <CodeBlock title="Response" badge={<Status code={200} />} lang="json" code={code.ME_RESPONSE} />
              <CodeBlock title="Without a token" badge={<Status code={401} />} lang="json" code={code.UNAUTHORIZED} />
            </>
          }
        >
          <p>
            The person the token belongs to, and the person an admin is viewing as, if any. While viewing,{" "}
            <code>viewingAs</code> has <code>sub</code>, <code>email</code>, <code>name</code>, <code>isAdmin</code>,{" "}
            <code>startedAt</code> and <code>endsAt</code>.
          </p>
          <p>
            <code>app</code> names the app calling, for an app’s own token: its client ID and the ids of the apps in the
            registry whose manifest names it. Services use it to give an app only what that app wrote. It is{" "}
            <code>null</code> for the shell’s token, which acts for the person in every app.
          </p>
        </Endpoint>
        <Endpoint
          id="post-apps"
          label="Register an app"
          method="POST"
          path="/apps"
          base={SHELL_API}
          who={ADMIN_ONLY}
          params={[
            {
              name: "manifestUrl",
              type: "string",
              required: true,
              description: (
                <>
                  The manifest’s address, ending in <code>/.well-known/ds-app.json</code>.
                </>
              ),
            },
            {
              name: "stage",
              type: "string",
              description: "The step of the journey the home lists the app under. Default: the manifest’s.",
            },
          ]}
          errors={[
            {
              status: 400,
              when: "The manifest can’t be fetched (not reachable, not 200, not JSON, too large, or from an address that isn’t allowed), or the body is wrong.",
            },
            ...ADMIN_ERRORS,
            { status: 409, when: "An app with that id is already registered, or the admin is viewing as someone." },
            { status: 422, when: <>The manifest doesn’t pass the schema. <code>errors</code> says why.</> },
          ]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.POST_REQUEST} />
              <CodeBlock title="Response, trimmed" badge={<Status code={201} />} lang="json" code={code.POST_RESPONSE} />
              <CodeBlock title="A manifest that doesn’t pass" badge={<Status code={422} />} lang="json" code={code.POST_422} />
            </>
          }
        >
          <p>
            The shell API fetches the manifest, checks it, and adds the app at the end of the home’s list. This is what{" "}
            <b>Register app</b> on Manage apps does.
          </p>
        </Endpoint>
        <Endpoint
          id="patch-app"
          label="Change an app"
          method="PATCH"
          path="/apps/{id}"
          base={SHELL_API}
          who={ADMIN_ONLY}
          params={[
            { name: "status", type: "string", description: <><code>live</code> or <code>in-design</code>.</> },
            { name: "stage", type: "string", description: "The step of the journey." },
          ]}
          errors={[
            { status: 400, when: "Neither status nor stage, or a value that isn’t allowed." },
            ...ADMIN_ERRORS,
            { status: 404, when: "No app with that id." },
            { status: 409, when: "The admin is viewing as someone." },
            { status: 422, when: <><code>live</code> for an app with no <code>entryUrl</code>.</> },
          ]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.PATCH_REQUEST} />
              <CodeBlock title="Response, trimmed" badge={<Status code={200} />} lang="json" code={code.PATCH_RESPONSE} />
            </>
          }
        >
          <p>Move an app to another step, or mark it live or in design. Send status, stage or both.</p>
        </Endpoint>
        <Endpoint
          id="delete-app"
          label="Remove an app"
          method="DELETE"
          path="/apps/{id}"
          base={SHELL_API}
          who={ADMIN_ONLY}
          errors={[
            ...ADMIN_ERRORS,
            { status: 404, when: "No app with that id." },
            { status: 409, when: "The admin is viewing as someone." },
          ]}
          examples={
            <>
              <CodeBlock title="Request" lang="bash" code={code.DELETE_REQUEST} />
              <CodeBlock title="Response" badge={<Status code={204} />} lang="http" code={code.DELETE_RESPONSE} />
            </>
          }
        >
          <p>The app leaves the home and the apps menu.</p>
        </Endpoint>
      </div>
      <h3>The app object</h3>
      <div className={styles.prose}>
        <p>
          The manifest’s fields, flattened (<code>launchMode</code>, <code>oidcClientId</code>,{" "}
          <code>requiredPermission</code>), and what the registry adds:
        </p>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <tbody>
            {[
              ["manifestUrl", "Where the manifest was read from. Null for the apps the registry starts with."],
              ["source", "seed for the apps the registry starts with; manifest for apps registered by address."],
              ["sortOrder", "The app’s place in the home’s order."],
              ["installedAt, updatedAt", "When it was registered, and last changed (ISO 8601)."],
            ].map(([field, meaning]) => (
              <tr key={field}>
                <th scope="row">
                  <code>{field}</code>
                </th>
                <td>{meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

const LANES = ["Your team", "Digital Service Tech Team", "Digital Service"] as const;

const REGISTRATION: { lane: 0 | 1 | 2; title: string; text: ReactNode }[] = [
  {
    lane: 0,
    title: "Register the app’s sign-in",
    text: (
      <>
        In <a href="/developers/apps">Your apps</a>, signed in with your OpenEarth account: its name and address. You get
        its client ID and secret at once, shown once.
      </>
    ),
  },
  {
    lane: 2,
    title: "In testing",
    text: "Only you can sign in to it. Anyone else is told the app is in testing.",
  },
  {
    lane: 0,
    title: "Make the app, and try it",
    text: (
      <>
        From the template, with the client ID and secret in <code>.env.local</code>. It serves <code>ds-app.json</code>,
        which names that client ID.
      </>
    ),
  },
  {
    lane: 0,
    title: "Ask to put it on the home",
    text: "Its address and the step of the journey. The first time, also who is behind it and what it does for cities.",
  },
  {
    lane: 1,
    title: "Review your first app",
    text: "On Manage apps: approve it, with its step, or decline it with a reason you see on Your apps. Approving it approves you.",
  },
  {
    lane: 2,
    title: "Read, check, show",
    text: "Digital Service reads your manifest, checks it names your client ID, lets everyone sign in, and puts your app on everyone’s home under that step.",
  },
  {
    lane: 1,
    title: "Later",
    text: "Your next apps go on the home as soon as you publish them. The Tech Team sees each one, and can take one down: it goes back to testing.",
  },
];

function GetRegistered() {
  return (
    <Section id="get-registered" title="Get registered">
      <div className={styles.prose}>
        <p>
          Your team registers the app and builds it. The Digital Service Tech Team checks your first app before it is on
          the home; after that, your apps go on the home as soon as you publish them.
        </p>
      </div>
      <div className={styles.lanes}>
        <div className={styles.laneHeads} aria-hidden="true">
          {LANES.map((lane) => (
            <span key={lane}>{lane}</span>
          ))}
        </div>
        <ol className={styles.laneSteps}>
          {REGISTRATION.map((step, index) => (
            <li key={step.title} className={styles.laneStep} data-lane={step.lane} style={{ gridRow: index + 1 }}>
              <span className={styles.laneOwner}>
                <span className={styles.laneNumber} aria-hidden="true">
                  {index + 1}
                </span>
                {LANES[step.lane]}
              </span>
              <b>{step.title}</b>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
      <h3>What you give, and when</h3>
      <ul className={styles.list}>
        <li>
          To register: the app’s name and address. The redirect URIs follow from it:{" "}
          <code>&lt;address&gt;/auth/callback</code> and <code>&lt;address&gt;/</code>.
        </li>
        <li>
          In the manifest: your client ID as <code>auth.oidcClientId</code>. Digital Service puts the app on the home only
          when it names your own client ID.
        </li>
        <li>
          To publish: the address and the step of the journey. The first time, who is behind the app and what it does for
          cities.
        </li>
      </ul>
      <p className={styles.note}>
        Locally, the shell API reads manifests from allowed addresses only. <code>scripts/lib/write-env.mjs</code> allows
        ports 3101 to 3104 (3104 for the app made in Quick start), and 3199 for a test.
      </p>
      <aside className={styles.proposal} aria-labelledby="adr-0003">
        <p className={styles.proposalHead}>
          <Badge kind="warning">Proposed</Badge>
          <b id="adr-0003">An address for each app (ADR 0003)</b>
        </p>
        <p>
          Each app would get a Digital Service address: a subdomain the Tech Team chooses when it registers the app. That
          would be the app’s only public address. Nothing is built, and the domain isn’t chosen.
        </p>
      </aside>
    </Section>
  );
}

const CHECKLIST: ReactNode[] = [
  "Made from the template, or the template copied into your repository.",
  "An OAuth client, registered in Your apps. The secret is in .env.local, never in git.",
  "A unique DS_COOKIE_PREFIX, and a DS_SESSION_SECRET of 32 or more characters.",
  "Silent sign-in works: sign in on the shell, open your app, and you are signed in.",
  "Signing out in your app signs you out of every app.",
  "/.well-known/ds-app.json passes schema v0.",
  "/api/health answers 200.",
  "DsFrame around every page, and GDS for everything.",
  "Your own database, with rows keyed by the person’s sub.",
  "getViewer() decides whose data to show, and nothing is saved while readOnly.",
];

const CHECKLIST_DATA: ReactNode[] = [
  "A contract: <provider>-to-<consumer>.yaml.",
  "A snapshot table, written in the same transaction that makes data final.",
  "/api/records/snapshots, behind the records key.",
  "records in the manifest, through recordsPath.",
];

function Checklist() {
  return (
    <Section id="checklist" title="Checklist">
      <div className={styles.prose}>
        <p>Before you ask to put your app on the home:</p>
      </div>
      <ul className={styles.checklist}>
        {CHECKLIST.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
      <div className={styles.prose}>
        <p>
          If other apps need your data <Badge kind="warning">Proposed</Badge>
        </p>
      </div>
      <ul className={styles.checklist}>
        {CHECKLIST_DATA.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </Section>
  );
}

const ADR_0004 =
  "https://github.com/Open-Earth-Foundation/ds-app-shell/blob/develop/docs/adr/0004-apps-that-already-exist.md";

type WayState = "today" | "not-built" | "proposed";

const WAY_STATE: Record<WayState, { kind: "good" | "neutral" | "warning"; label: string }> = {
  today: { kind: "good", label: "Works today" },
  "not-built": { kind: "neutral", label: "Not built yet" },
  proposed: { kind: "warning", label: "Proposed" },
};

const WAYS: {
  id: string;
  title: string;
  state: WayState;
  summary: ReactNode;
  change: ReactNode;
  see: ReactNode;
  accounts: ReactNode;
}[] = [
  {
    id: "way-link",
    title: "A link on the home",
    state: "not-built",
    summary: "Your app stays as it is. Its tile on the home opens it, and it keeps its own sign-in.",
    change: "Nothing in your app. You write a manifest, or send it to the Digital Service Tech Team.",
    see: "Your app on their home, marked as having its own sign-in. They sign in again, with your app’s account.",
    accounts: "Stay with your app.",
  },
  {
    id: "way-sign-in",
    title: "Sign in with Digital Service, beside your own",
    state: "today",
    summary: (
      <>
        A “Sign in with Digital Service” button on your sign-in page. Your own sign-in stays, for everyone else.
      </>
    ),
    change: (
      <>
        Your sign-in page: the button and an OpenID Connect client, with a client from{" "}
        <a href="/developers/apps">Your apps</a>.
      </>
    ),
    see: "From their home, they land in your app signed in. The first time, Digital Service asks them to allow it.",
    accounts: "Stay with your app.",
  },
  {
    id: "way-linked",
    title: "Linked accounts",
    state: "today",
    summary:
      "Someone with an account in your app and one in Digital Service ends up with one account in your app, which opens both ways.",
    change: "A link step after Sign in with Digital Service, with proof that the old account is theirs.",
    see: "One account. They prove once that the old one is theirs.",
    accounts: "Stay with your app, or move into OpenEarth Identity where that is allowed.",
  },
  {
    id: "way-move",
    title: "A full move",
    state: "today",
    summary: "Your app becomes a Digital Service app like a new one, and its own passwords go.",
    change: (
      <>
        Sign-in, the look (<code>DsFrame</code> and GDS), the manifest, a health check and sign-out: everything on this
        page.
      </>
    ),
    see: "An app like every other app in Digital Service.",
    accounts: "In OpenEarth Identity, moved or linked first.",
  },
];

const WAY_DATA = {
  id: "way-data",
  title: "Data only, at any step",
  state: "proposed" as WayState,
  summary:
    "Your app hands data to the data warehouse through a contract, so other apps can use it. It goes with any of the four, and doesn’t touch sign-in.",
  change: (
    <>
      A contract, a snapshot table and an endpoint, as in <a href="#warehouse">Hand data to the warehouse</a>.
    </>
  ),
  see: "Your app’s data in other Digital Service apps, as your contract says.",
  accounts: "Stay with your app.",
};

const COMPARE_HEADS = ["1. A link", "2. Sign in with Digital Service", "3. Linked accounts", "4. A full move", "5. Data only"];

const COMPARE: [string, string[]][] = [
  ["One account", ["No", "Yes, for people who use the button", "Yes", "Yes", "Doesn’t apply"]],
  ["Your accounts", ["Stay yours", "Stay yours", "Stay yours, or move", "Move to OpenEarth Identity", "Stay yours"]],
  ["Top bar and apps menu", ["No", "If you add them", "As in 2", "Yes", "No"]],
  ["Sign out of everything", ["No", "On the same site", "As in 2", "Yes", "Doesn’t apply"]],
  ["Your data in other apps", ["No", "No", "No", "With 5", "Yes"]],
  ["Works today", ["No", "Yes", "Yes", "Yes", "Proposed"]],
];

const PICK: { when: string; way: string; label: string }[] = [
  { when: "You can’t change your app yet.", way: "way-link", label: "1. A link on the home" },
  {
    when: "You want one account for people, and to keep your own users.",
    way: "way-sign-in",
    label: "2. Sign in with Digital Service, with 3",
  },
  {
    when: "You are rebuilding your app, or moving it into Digital Service.",
    way: "way-move",
    label: "4. A full move",
  },
  { when: "Other apps need your data.", way: "way-data", label: "5. Data only, with any of the others" },
];

function WayCard({ way, number, aside }: { way: (typeof WAYS)[number]; number: number; aside?: boolean }) {
  const state = WAY_STATE[way.state];
  return (
    <li id={way.id} className={aside ? `${styles.way} ${styles.wayAside}` : styles.way} tabIndex={-1}>
      <div className={styles.wayHead}>
        <span className={styles.wayNumber} aria-hidden="true">
          {number}
        </span>
        <h3 className={styles.wayTitle}>
          <span className="visually-hidden">{number}. </span>
          {way.title}
        </h3>
        <Badge kind={state.kind}>{state.label}</Badge>
      </div>
      <p className={styles.waySummary}>{way.summary}</p>
      <dl className={styles.wayFacts}>
        <div>
          <dt>You change</dt>
          <dd>{way.change}</dd>
        </div>
        <div>
          <dt>People see</dt>
          <dd>{way.see}</dd>
        </div>
        <div>
          <dt>Accounts</dt>
          <dd>{way.accounts}</dd>
        </div>
      </dl>
    </li>
  );
}

function ExistingApps() {
  return (
    <Section id="existing-apps" title="Already have an app?" proposed>
      <Alert kind="warning" title="Proposed, not decided">
        This is ADR 0004, for the team to decide. Ways 2, 3 and 4 work with Digital Service as it is today. Ways 1 and 5
        need changes in Digital Service that aren’t built yet.
      </Alert>
      <div className={styles.prose}>
        <p>
          Your app may already have its own sign-in, its own users and its own data, and people who use it every day. You
          don’t have to rebuild it to join Digital Service.
        </p>
        <p>
          There are five ways in, from a link on the home to a full move. Most apps take them one at a time: each one
          brings your app a little closer to the rest of Digital Service.
        </p>
      </div>
      <ol className={styles.ways} aria-label="Five ways in, from the least change to the most">
        {WAYS.map((way, index) => (
          <WayCard key={way.id} way={way} number={index + 1} />
        ))}
        <WayCard way={WAY_DATA} number={5} aside />
      </ol>

      <h3>How they compare</h3>
      <div
        className={`${styles.tableWrap} ${styles.tableScroll}`}
        role="region"
        aria-label="How the five ways compare"
        tabIndex={0}
      >
        <table className={`${styles.table} ${styles.compareTable}`}>
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">What</span>
              </th>
              {COMPARE_HEADS.map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARE.map(([row, cells]) => (
              <tr key={row}>
                <th scope="row">{row}</th>
                {cells.map((cell, index) => (
                  <td key={index} data-answer={cell === "Yes" ? "yes" : cell === "No" ? "no" : undefined}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Which way is yours</h3>
      <ul className={styles.pick}>
        {PICK.map((item) => (
          <li key={item.way}>
            <span>{item.when}</span>
            <a href={`#${item.way}`}>{item.label}</a>
          </li>
        ))}
      </ul>

      <h3>Link accounts safely</h3>
      <div className={styles.prose}>
        <p>
          With ways 2 and 3, someone may already have an account in your app when they first sign in with Digital
          Service. Linking the two is where accounts get taken over when it is done carelessly. The rules:
        </p>
      </div>
      <ul className={styles.list}>
        <li>
          <b>Never link on the email alone.</b> Ask for proof that the old account is theirs: its password, once, or a
          link sent to its email. Anyone can sign up somewhere with someone else’s address.
        </li>
        <li>
          <b>Keep the pending link on your server</b>, in the person’s session. Never in a URL or a form field.
        </li>
        <li>
          <b>Store the Digital Service user id on the account</b>: <code>sub</code>, in a column of its own, unique. From
          then on, find people by <code>sub</code>. An email can change; the <code>sub</code> doesn’t.
        </li>
        <li>
          <b>Two accounts with the same email?</b> Show both, and let the person pick one. Leave the others as they are.
        </li>
        <li>
          <b>Let people unlink</b> Digital Service in their account settings.
        </li>
      </ul>
      <CodeBlock title="One column on your users table" lang="sql" code={code.LINK_SQL} />
      <CodeBlock title="Sign in, link, or make an account" lang="ts" code={code.LINK_TS} />

      <aside className={styles.proposal} aria-labelledby="adr-0004">
        <p className={styles.proposalHead}>
          <Badge kind="warning">Proposed</Badge>
          <b id="adr-0004">Apps that already exist (ADR 0004)</b>
        </p>
        <p>
          The five ways in detail: what Digital Service would add for each, moving accounts into OpenEarth Identity, and
          the open questions. Tell the Digital Service Tech Team which way you want before you start.
        </p>
        <p>
          <a href={ADR_0004}>Read ADR 0004 on GitHub</a>
        </p>
      </aside>
    </Section>
  );
}
