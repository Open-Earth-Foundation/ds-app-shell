"use client";

import { Alert, Button } from "@open-earth-foundation/gds-react";
import { useActionState, useId, useState } from "react";
import { type ShellApp, STAGES, type Stage } from "@/lib/api";
import { type ActionState, updateApp } from "./actions";
import styles from "./admin.module.css";

const initial: ActionState = { ok: null, message: "" };

/** The step of the journey an app shows under on the home. The OEF admin can move it. */
export function StepForm({ app }: { app: Pick<ShellApp, "id" | "name" | "stage"> }) {
  const [state, action, pending] = useActionState(updateApp, initial);
  const [chosen, setChosen] = useState<Stage>(app.stage);
  const selectId = useId();
  return (
    <div className={styles.step}>
      <form action={action} className={styles.stepForm}>
        <input type="hidden" name="id" value={app.id} />
        <input type="hidden" name="name" value={app.name} />
        <label htmlFor={selectId} className="visually-hidden">
          Step of the journey for {app.name}
        </label>
        <select id={selectId} name="stage" value={chosen} onChange={(event) => setChosen(event.target.value as Stage)}>
          {STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
        <Button
          type="submit"
          name="intent"
          value="stage"
          variant="secondary"
          size="sm"
          disabled={pending || chosen === app.stage}
          aria-label={`Move ${app.name}`}
        >
          Move
        </Button>
      </form>
      <div aria-live="polite">
        {state.ok === false ? (
          <Alert kind="critical" title={state.message} />
        ) : state.ok ? (
          <span className={styles.muted}>{state.message}</span>
        ) : null}
      </div>
    </div>
  );
}
