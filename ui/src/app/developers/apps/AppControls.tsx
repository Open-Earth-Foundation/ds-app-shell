"use client";

import { Alert, Button, Dialog, TextField } from "@open-earth-foundation/gds-react";
import { useActionState, useId, useState } from "react";
import { STAGES, type Stage } from "@/lib/api";
import { deleteApp, type FormState, makeNewSecret, publishApp } from "./actions";
import styles from "./apps.module.css";
import { SecretOnce } from "./SecretOnce";

const initial: FormState = { ok: null, message: "" };

function Problem({ state }: { state: FormState }) {
  if (state.ok !== false) return null;
  return (
    <Alert kind="critical" title={state.message}>
      {state.details?.length ? (
        <ul className={styles.details}>
          {state.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      ) : null}
    </Alert>
  );
}

/**
 * Puts the app on the home. An approved developer's app goes there at once;
 * otherwise the Tech Team is asked, with who is behind it and what it does.
 */
export function PublishForm({
  clientId,
  approved,
  defaultUrl,
  disabled,
}: {
  clientId: string;
  approved: boolean;
  defaultUrl: string;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState(publishApp, initial);
  const stageId = useId();
  const purposeId = useId();
  if (state.ok) {
    return (
      <div aria-live="polite">
        <Alert kind="good" title={state.message} />
      </div>
    );
  }
  return (
    <form action={action} className={styles.publish}>
      <input type="hidden" name="clientId" value={clientId} />
      <h4>{approved ? "Put it on the home" : "Ask to put it on the home"}</h4>
      <p className={styles.muted}>
        {approved
          ? "You are an approved developer, so it goes on everyone’s home at once. The Tech Team sees it and can take it down."
          : "The Digital Service Tech Team checks your first app. Once they approve it, your next apps go on the home at once."}
      </p>
      <div className={styles.formRow}>
        <TextField
          className={styles.field}
          label="Address of the app"
          name="appUrl"
          type="url"
          required
          defaultValue={defaultUrl}
          autoComplete="off"
          description="Digital Service reads its manifest at /.well-known/ds-app.json. It must name this client ID."
        />
        <div className={styles.selectField}>
          <label htmlFor={stageId}>
            Step of the journey <span className={styles.required}>required</span>
          </label>
          <select id={stageId} name="stage" required defaultValue="" aria-describedby={`${stageId}-help`}>
            <option value="" disabled>
              Choose a step
            </option>
            {STAGES.map((stage: Stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
          <p id={`${stageId}-help`}>Where the home shows it.</p>
        </div>
      </div>
      {approved ? null : (
        <>
          <TextField
            className={styles.field}
            label="Who is behind the app"
            name="organization"
            required
            maxLength={200}
            autoComplete="organization"
            description="Your organisation or team."
          />
          <div className={styles.textareaField}>
            <label htmlFor={purposeId}>
              What it does for cities <span className={styles.required}>required</span>
            </label>
            <textarea id={purposeId} name="purpose" rows={3} required maxLength={2000} />
          </div>
        </>
      )}
      <div className={styles.formFoot}>
        <Button type="submit" disabled={pending || disabled}>
          {pending ? "Sending…" : approved ? "Publish" : "Ask the Tech Team"}
        </Button>
      </div>
      <div aria-live="polite">
        <Problem state={state} />
      </div>
    </form>
  );
}

/** A new secret, after asking. The old one stops working at once. */
export function NewSecret({ clientId, name, issuer, disabled }: { clientId: string; name: string; issuer: string; disabled: boolean }) {
  const [state, action, pending] = useActionState(makeNewSecret, initial);
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.control}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger render={<Button variant="secondary" size="sm" disabled={pending || disabled} />}>
          Make a new secret
        </Dialog.Trigger>
        <Dialog.Popup
          title={`A new secret for ${name}?`}
          description="The old secret stops working at once, so the app can’t sign anyone in until it has the new one."
          footer={
            <>
              <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
              <form action={action} onSubmit={() => setOpen(false)}>
                <input type="hidden" name="clientId" value={clientId} />
                <input type="hidden" name="name" value={name} />
                <Button type="submit">Make a new secret</Button>
              </form>
            </>
          }
        />
      </Dialog.Root>
      <div aria-live="polite" className={styles.controlResult}>
        {state.ok && state.secret ? (
          <>
            <Alert kind="good" title={state.message} />
            <SecretOnce clientId={state.secret.clientId} secret={state.secret.secret} issuer={issuer} />
          </>
        ) : (
          <Problem state={state} />
        )}
      </div>
    </div>
  );
}

/** Deletes the app's sign-in, after asking, and takes it off the home. */
export function DeleteApp({ clientId, name, onHome, disabled }: { clientId: string; name: string; onHome: boolean; disabled: boolean }) {
  const [state, action, pending] = useActionState(deleteApp, initial);
  return (
    <div className={styles.control}>
      <Dialog.Root>
        <Dialog.Trigger render={<Button variant="ghost" size="sm" disabled={pending || disabled} />}>Delete the app</Dialog.Trigger>
        <Dialog.Popup
          title={`Delete ${name}?`}
          description={
            onHome
              ? "It leaves everyone’s home, nobody can sign in to it again, and its client ID and secret stop working. This can’t be undone."
              : "Nobody can sign in to it again, and its client ID and secret stop working. This can’t be undone."
          }
          footer={
            <>
              <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
              <form action={action}>
                <input type="hidden" name="clientId" value={clientId} />
                <input type="hidden" name="name" value={name} />
                <Button type="submit" variant="destructive">
                  Delete the app
                </Button>
              </form>
            </>
          }
        />
      </Dialog.Root>
      <div aria-live="polite" className={styles.controlResult}>
        <Problem state={state} />
      </div>
    </div>
  );
}
