import { DsAppTile } from "@open-earth-foundation/ds-app-sdk/react";
import { Badge } from "@/components/gds";
import type { PublishRequest, ReviewQueue as Queue } from "@/lib/api";
import styles from "./admin.module.css";
import { ReviewActions, TakeDown } from "./ReviewActions";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function who(request: PublishRequest): string {
  const { name, email } = request.developer;
  return name && email ? `${name} (${email})` : (name ?? email ?? "Unknown developer");
}

/**
 * Apps developers want on the home. The first app of a developer waits here;
 * approving it approves the developer, whose next apps go on the home at once
 * and are listed under "Put on the home by developers", where they can be taken down.
 */
export function ReviewQueue({ queue }: { queue: Queue }) {
  return (
    <>
      <section className={styles.list} aria-labelledby="waiting-heading">
        <div className={styles.sectionHead}>
          <h2 id="waiting-heading">
            Waiting for review{" "}
            {queue.waiting.length > 0 ? <Badge kind="info">{String(queue.waiting.length)}</Badge> : null}
          </h2>
          <p className={styles.sectionLead}>
            Developers register their own apps in <a href="/developers/apps">Your apps</a>. Their first app comes here.
            Approving it puts it on the home, lets everyone sign in to it, and approves the developer: their next apps
            go on the home at once.
          </p>
        </div>
        {queue.waiting.length === 0 ? (
          <p className={styles.empty}>Nothing is waiting.</p>
        ) : (
          <ul className={styles.requests}>
            {queue.waiting.map((request) => (
              <li key={request.id} className={styles.request} aria-labelledby={`request-${request.id}`}>
                <div className={styles.requestHead}>
                  <DsAppTile name={request.appName} icon={request.icon} />
                  <div className={styles.requestTitle}>
                    <b id={`request-${request.id}`}>{request.appName}</b>
                    {request.tagline ? <span className={styles.muted}>{request.tagline}</span> : null}
                  </div>
                </div>
                <dl className={styles.requestFacts}>
                  <dt>From</dt>
                  <dd>{who(request)}</dd>
                  <dt>Behind it</dt>
                  <dd>{request.organization ?? "Not given"}</dd>
                  <dt>For cities</dt>
                  <dd>{request.purpose ?? "Not given"}</dd>
                  <dt>Address</dt>
                  <dd>
                    <a href={request.appUrl} target="_blank" rel="noreferrer">
                      {request.appUrl}
                    </a>
                  </dd>
                  <dt>Client ID</dt>
                  <dd>
                    <code>{request.clientId}</code>
                  </dd>
                  <dt>Sent</dt>
                  <dd>{formatDate(request.createdAt)}</dd>
                </dl>
                <ReviewActions id={request.id} name={request.appName} stage={request.stage} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {queue.published.length > 0 ? (
        <section className={styles.list} aria-labelledby="by-developers-heading">
          <div className={styles.sectionHead}>
            <h2 id="by-developers-heading">Put on the home by developers</h2>
            <p className={styles.sectionLead}>
              Approved by you, or published by an approved developer. Taking one down sends it back to testing.
            </p>
          </div>
          <ul className={styles.requests}>
            {queue.published.map((request) => (
              <li key={request.id} className={styles.publishedRow}>
                <span className={styles.appCell}>
                  <DsAppTile name={request.appName} icon={request.icon} />
                  <span>
                    <b>{request.appName}</b>
                    <span className={styles.muted}>
                      {who(request)} · under {request.stage}
                    </span>
                  </span>
                </span>
                <span className={styles.muted}>
                  {request.review === "direct"
                    ? `Published by an approved developer on ${formatDate(request.decidedAt ?? request.createdAt)}`
                    : `Approved${request.decidedBy ? ` by ${request.decidedBy}` : ""} on ${formatDate(request.decidedAt ?? request.createdAt)}`}
                </span>
                <TakeDown id={request.id} name={request.appName} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
