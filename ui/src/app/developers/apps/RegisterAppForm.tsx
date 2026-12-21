"use client";

import { Alert, Button, TextField } from "@open-earth-foundation/gds-react";
import { useActionState, useId } from "react";
import { type FormState, registerApp } from "./actions";
import styles from "./apps.module.css";
import { SecretOnce } from "./SecretOnce";

const initial: FormState = { ok: null, message: "" };

/** Registers an app's sign-in. It starts in testing: only its developer can sign in. */
export function RegisterAppForm({ issuer, disabled }: { issuer: string; disabled: boolean }) {
  const [state, action, pending] = useActionState(registerApp, initial);
  const descriptionId = useId();
  const othersId = useId();

  return (
    <section className={styles.panel} aria-labelledby="register-heading">
      <div className={styles.panelHead}>
        <h2 id="register-heading">Register an app</h2>
        <p>You get its client ID and secret at once. Until it is published, only you can sign in to it.</p>
      </div>
      {state.ok && state.secret ? (
        <div className={styles.created} aria-live="polite">
          <Alert kind="good" title={state.message}>
            Put these in your app, run it, and sign in to check. Then put it on the home, below.
          </Alert>
          <SecretOnce clientId={state.secret.clientId} secret={state.secret.secret} issuer={issuer} />
        </div>
      ) : null}
      <form action={action} className={styles.form}>
        <div className={styles.formRow}>
          <TextField
            className={styles.field}
            label="Name"
            name="name"
            required
            maxLength={64}
            autoComplete="off"
            placeholder="Tree planting tracker"
            description="People see it when they sign in: “Sign in to …”."
          />
          <TextField
            className={styles.field}
            label="Address of the app"
            name="address"
            type="url"
            required
            autoComplete="off"
            placeholder="http://localhost:3103"
            description="Where it runs. Sign-in returns to <address>/auth/callback."
          />
        </div>
        <div className={styles.textareaField}>
          <label htmlFor={descriptionId}>Description</label>
          <textarea id={descriptionId} name="description" rows={2} maxLength={2000} aria-describedby={`${descriptionId}-help`} />
          <p id={`${descriptionId}-help`}>Optional. Shown when the app asks someone for permission.</p>
        </div>
        <TextField
          className={styles.field}
          label="Logo address"
          name="logoUri"
          type="url"
          autoComplete="off"
          placeholder="https://example.org/logo.svg"
          description="Optional. A square image at an https address, shown on the sign-in page."
        />
        <details className={styles.more}>
          <summary>Other return addresses</summary>
          <div className={styles.textareaField}>
            <label htmlFor={othersId}>Return addresses, one per line</label>
            <textarea id={othersId} name="otherRedirectUris" rows={2} className={styles.mono} aria-describedby={`${othersId}-help`} />
            <p id={`${othersId}-help`}>Only if the app also runs elsewhere, for example a test server.</p>
          </div>
        </details>
        <div className={styles.formFoot}>
          <Button type="submit" disabled={pending || disabled}>
            {pending ? "Registering…" : "Register the app"}
          </Button>
        </div>
        <div aria-live="polite">
          {state.ok === false ? (
            <Alert kind="critical" title={state.message}>
              {state.details?.length ? (
                <ul className={styles.details}>
                  {state.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              ) : null}
            </Alert>
          ) : null}
        </div>
      </form>
    </section>
  );
}
