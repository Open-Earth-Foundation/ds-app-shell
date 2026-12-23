import type { Metadata } from "next";
import { Suspense } from "react";
import { Alert, Badge, Button } from "@/components/gds";
import { ShellFrame, ShellLoading } from "@/components/ShellFrame";
import { type DeveloperApp, getDeveloperApps, getMe, listApps, pageViewer, STAGES } from "@/lib/api";
import { ds } from "@/lib/ds";
import { formatDate } from "@/lib/format";
import { PublicFrame } from "../../PublicFrame";
import { DeleteApp, NewSecret, PublishForm } from "./AppControls";
import styles from "./apps.module.css";
import { RegisterAppForm } from "./RegisterAppForm";
import { CopyField } from "./SecretOnce";

export const metadata: Metadata = { title: "Your apps" };

const RETURN_TO = "/developers/apps";

export default function YourAppsPage({ searchParams }: PageProps<"/developers/apps">) {
  return (
    <Suspense fallback={<ShellLoading>Loading your apps…</ShellLoading>}>
      <YourApps searchParams={searchParams} />
    </Suspense>
  );
}

async function YourApps({ searchParams }: { searchParams: PageProps<"/developers/apps">["searchParams"] }) {
  const session = await ds.getSession();
  if (!session) return <SignedOut />;
  const [apps, me, overview, query] = await Promise.all([
    listApps().catch(() => null),
    getMe(session.accessToken).catch(() => null),
    getDeveloperApps(session.accessToken).catch((error: unknown) => (error instanceof Error ? error : new Error(String(error)))),
    searchParams,
  ]);
  const viewer = pageViewer(me, session.user);
  const viewing = Boolean(viewer.actor);
  // What an action that redirects here says it did.
  const one = (key: string) => (typeof query[key] === "string" ? query[key] : null);
  const [deleted, published, sent] = [one("deleted"), one("published"), one("sent")];
  const stage = STAGES.find((each) => each === one("stage"));
  const issuer = (process.env.DS_OIDC_ISSUER ?? "").replace(/\/+$/, "");

  return (
    <ShellFrame viewer={viewer} apps={apps ?? []}>
      <div className="page-head">
        <a className={styles.back} href="/developers">
          For app teams
        </a>
        <h1>Your apps</h1>
        <p>Register your app’s sign-in, try it, then put it on everyone’s home.</p>
        {issuer ? (
          <p>
            The sign-in itself lives in OpenEarth Identity, so an app you register here is also in{" "}
            <a href={`${issuer}/developers/apps/`}>your apps there</a>, and the other way round. To connect it, follow{" "}
            <a href={`${issuer}/developers/`}>OpenEarth Identity’s developer docs</a>.
          </p>
        ) : null}
      </div>

      <ol className={styles.steps} aria-label="How an app joins Digital Service">
        <li>
          <b>Register</b>
          <span>Its client ID and secret, at once.</span>
        </li>
        <li>
          <b>Try it</b>
          <span>In testing, only you can sign in to it.</span>
        </li>
        <li>
          <b>Put it on the home</b>
          <span>The Tech Team checks your first app. After that, yours go on at once.</span>
        </li>
      </ol>

      {viewing ? (
        <Alert kind="info" title="You are viewing as someone, which is read only">
          These are your own apps. Stop viewing to change them.
        </Alert>
      ) : null}
      {deleted ? <Alert kind="good" title={`${deleted} is deleted. Nobody can sign in to it any more.`} /> : null}
      {published ? (
        <Alert kind="good" title={`${published} is on the home now${stage ? `, under ${stage}` : ""}.`}>
          Everyone can sign in to it. The Digital Service Tech Team sees it and can take it down.
        </Alert>
      ) : null}
      {sent ? (
        <Alert kind="good" title={`${sent} is waiting for the Digital Service Tech Team.`}>
          Their answer appears on its card below. Meanwhile, only you can sign in to it.
        </Alert>
      ) : null}

      {overview instanceof Error ? (
        <Alert kind="warning" title="Your apps can’t be shown right now">
          {overview.message} Try again in a moment.
        </Alert>
      ) : (
        <>
          {overview.developer.approved ? (
            <Alert kind="good" title="You are an approved developer">
              Your apps go on the home as soon as you publish them. The Digital Service Tech Team sees each one and can take
              it down.
            </Alert>
          ) : null}
          <RegisterAppForm issuer={issuer} disabled={viewing} />
          <section className={styles.list} aria-labelledby="apps-heading">
            <h2 id="apps-heading">
              {overview.apps.length === 0 ? "No apps yet" : `${overview.apps.length} ${overview.apps.length === 1 ? "app" : "apps"}`}
            </h2>
            {overview.apps.length === 0 ? (
              <p className={styles.mutedText}>Register one above. It appears here, with what to do next.</p>
            ) : (
              overview.apps.map((app) => (
                <AppCard
                  key={app.client.clientId}
                  app={app}
                  approved={overview.developer.approved}
                  issuer={issuer}
                  disabled={viewing}
                />
              ))
            )}
          </section>
        </>
      )}
    </ShellFrame>
  );
}

function SignedOut() {
  return (
    <PublicFrame paneClassName="page">
      <div className="page-head">
        <a className={styles.back} href="/developers">
          For app teams
        </a>
        <h1>Your apps</h1>
        <p>Sign in with your OpenEarth account to register an app and put it on the home.</p>
      </div>
      <p>
        <Button
          nativeButton={false}
          render={
            // eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler: needs a full page load
            <a href={`/auth/login?returnTo=${encodeURIComponent(RETURN_TO)}`} className="button-link" role="link" />
          }
        >
          Sign in
        </Button>
      </p>
    </PublicFrame>
  );
}

function appName(app: DeveloperApp): string {
  return app.client.name.en ?? Object.values(app.client.name)[0] ?? app.client.clientId;
}

function AppMark({ name, logoUri }: { name: string; logoUri: string | null }) {
  if (logoUri) {
    // eslint-disable-next-line @next/next/no-img-element -- any address the developer gave; next/image would need it allow-listed
    return <img className={styles.mark} src={logoUri} alt="" width={40} height={40} />;
  }
  return (
    <span className={`${styles.mark} ${styles.markLetter}`} aria-hidden="true">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function AppCard({ app, approved, issuer, disabled }: { app: DeveloperApp; approved: boolean; issuer: string; disabled: boolean }) {
  const name = appName(app);
  const { client, request, onHome } = app;
  const waiting = request?.status === "waiting";
  // An app the Tech Team took down goes through them again.
  const direct = approved && request?.status !== "taken-down";
  const address = (() => {
    const callback = client.redirectUris.find((uri) => uri.endsWith("/auth/callback")) ?? client.redirectUris[0];
    try {
      return new URL(callback).origin;
    } catch {
      return "";
    }
  })();
  const headingId = `app-${client.clientId}`;

  return (
    <article className={styles.app} aria-labelledby={headingId}>
      <header className={styles.appHead}>
        <AppMark name={name} logoUri={client.logoUri} />
        <div className={styles.appTitle}>
          <h3 id={headingId}>{name}</h3>
          <div className={styles.badges}>
            {onHome ? (
              <Badge kind="good">On the home, under {onHome.stage}</Badge>
            ) : waiting ? (
              <Badge kind="info">Waiting for the Tech Team</Badge>
            ) : request?.status === "declined" ? (
              <Badge kind="critical">Declined</Badge>
            ) : request?.status === "taken-down" ? (
              <Badge kind="warning">Taken down</Badge>
            ) : (
              <Badge kind="neutral">Not on the home</Badge>
            )}
            {client.testing ? (
              <Badge kind="warning">Testing: only you can sign in</Badge>
            ) : (
              <Badge kind="neutral">Everyone can sign in</Badge>
            )}
          </div>
        </div>
      </header>

      {request?.status === "declined" ? (
        <Alert kind="critical" title="The Tech Team declined it">
          {request.reason ?? "No reason given."} Change what they asked, then ask again below.
        </Alert>
      ) : null}
      {request?.status === "taken-down" ? (
        <Alert kind="warning" title="The Tech Team took it off the home">
          {request.reason ?? "No reason given."} It is back in testing. Ask again below when it is fixed.
        </Alert>
      ) : null}
      {waiting ? (
        <Alert kind="info" title={`Sent to the Digital Service Tech Team on ${formatDate(request.createdAt)}`}>
          They check what it does and where it goes on the home. Their answer appears here. Meanwhile, only you can sign
          in to it.
        </Alert>
      ) : null}
      {onHome && onHome.status === "in-design" ? (
        <p className={styles.mutedText}>Its manifest says it is in design, so the home lists it but can’t open it yet.</p>
      ) : null}

      <div className={styles.appBody}>
        <CopyField label="Client ID" value={client.clientId} />
        <dl className={styles.facts}>
          <dt>Returns to</dt>
          <dd>
            {client.redirectUris.map((uri) => (
              <code key={uri}>{uri}</code>
            ))}
          </dd>
          <dt>Registered</dt>
          <dd>{formatDate(client.created)}</dd>
        </dl>
      </div>

      {!onHome && !waiting ? (
        <PublishForm clientId={client.clientId} approved={direct} defaultUrl={address} disabled={disabled} />
      ) : null}

      <footer className={styles.appFoot}>
        <NewSecret clientId={client.clientId} name={name} issuer={issuer} disabled={disabled} />
        <DeleteApp clientId={client.clientId} name={name} onHome={Boolean(onHome)} disabled={disabled} />
      </footer>
    </article>
  );
}
