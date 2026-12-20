import { Alert, Button, Card, TextField } from "@/components/gds";
import { APP } from "@/ds-app";
import { readRecord } from "@/lib/db";
import { ds } from "@/lib/ds";
import { save } from "./actions";

const when = (date: Date) =>
  date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" }) + " UTC";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [session, params] = await Promise.all([ds.getSession(), searchParams]);

  if (!session) {
    return (
      <main id="main" className="page">
        <div className="page-head">
          <h1>{APP.name}</h1>
          <p>{APP.tagline}</p>
        </div>
        {params.signin === "failed" ? (
          <Alert kind="critical" title="Signing in didn’t work">
            Try again. If it keeps happening, contact your Digital Service administrator.
          </Alert>
        ) : null}
        <Card title="Sign in to continue">
          <p className="muted">Use your Digital Service account.</p>
          <div>
            <Button nativeButton={false} render={<a href="/auth/login?returnTo=%2F" className="button-link" />}>
              Sign in
            </Button>
          </div>
        </Card>
      </main>
    );
  }

  const record = await readRecord(session.user.sub);
  return (
    <main id="main" className="page">
      <div className="page-head">
        <h1>{APP.name}</h1>
        <p>{APP.tagline}</p>
      </div>
      <div className="grid">
        <Card title="Signed in with Digital Service">
          <dl className="facts">
            <dt>Name</dt>
            <dd>{session.user.name ?? "Not given"}</dd>
            <dt>Email</dt>
            <dd>{session.user.email ?? "Not given"}</dd>
            <dt>Digital Service user id</dt>
            <dd>
              <code>{session.user.sub}</code>
            </dd>
          </dl>
        </Card>
        <Card title={`Your ${APP.recordLabel.toLowerCase()}`}>
          <form action={save} className="form">
            <TextField
              label={APP.recordLabel}
              name="value"
              defaultValue={record?.value ?? ""}
              maxLength={500}
              description={`Saved in ${APP.name}’s own database.`}
            />
            <div>
              <Button type="submit">Save</Button>
            </div>
          </form>
          <div aria-live="polite">
            {record ? (
              <p className="muted">
                Saved {when(record.updatedAt)}: <b>{record.value || "(empty)"}</b>
              </p>
            ) : (
              <p className="muted">Nothing saved yet.</p>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
