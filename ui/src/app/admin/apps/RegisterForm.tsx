"use client";

import { Alert, Button, TextField } from "@open-earth-foundation/gds-react";
import { useActionState } from "react";
import { type ActionState, registerApp } from "./actions";
import styles from "./admin.module.css";

const initial: ActionState = { ok: null, message: "" };

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerApp, initial);
  return (
    <form action={action} className={styles.register} aria-labelledby="register-heading">
      <h2 id="register-heading">Register an app</h2>
      <div className={styles.registerRow}>
        <TextField
          className={styles.registerField}
          label="Address of the app"
          name="manifestUrl"
          type="url"
          required
          autoComplete="off"
          placeholder="http://localhost:3103"
          description="Digital Service reads the app’s manifest at /.well-known/ds-app.json, checks it and adds the app."
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Registering…" : "Register app"}
        </Button>
      </div>
      <div aria-live="polite">
        {state.ok === null ? null : (
          <Alert kind={state.ok ? "good" : "critical"} title={state.message}>
            {state.details?.length ? (
              <ul className={styles.details}>
                {state.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            ) : null}
          </Alert>
        )}
      </div>
    </form>
  );
}
