"use client";

import { Alert, Button, TextField } from "@open-earth-foundation/gds-react";
import { useActionState, useId } from "react";
import { FormProblem } from "@/components/FormProblem";
import type { ActionState } from "@/lib/actions";
import { STAGES } from "@/lib/api";
import { registerApp } from "./actions";
import styles from "./admin.module.css";

const initial: ActionState = { ok: null, message: "" };

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerApp, initial);
  const stageId = useId();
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
          placeholder="http://localhost:3102"
          description="Digital Service reads the app’s manifest at /.well-known/ds-app.json, checks it and adds the app. Adding it is your review: everyone can then sign in to the app the manifest names."
        />
        <div className={styles.stageField}>
          <label htmlFor={stageId}>
            Step of the journey <span className={styles.required}>required</span>
          </label>
          <select id={stageId} name="stage" required defaultValue="" aria-describedby={`${stageId}-help`}>
            <option value="" disabled>
              Choose a step
            </option>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
          <p id={`${stageId}-help`}>Where the home shows the app.</p>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Registering…" : "Register app"}
        </Button>
      </div>
      <div aria-live="polite">
        {state.ok ? <Alert kind="good" title={state.message} /> : <FormProblem state={state} />}
      </div>
    </form>
  );
}
