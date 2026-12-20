"use client";

import { Alert, Button, Dialog } from "@open-earth-foundation/gds-react";
import { useActionState } from "react";
import type { ShellApp } from "@/lib/api";
import { type ActionState, updateApp } from "./actions";
import styles from "./admin.module.css";

const initial: ActionState = { ok: null, message: "" };

export function AppActions({ app }: { app: Pick<ShellApp, "id" | "name" | "status" | "entryUrl"> }) {
  const [state, action, pending] = useActionState(updateApp, initial);
  const hidden = (
    <>
      <input type="hidden" name="id" value={app.id} />
      <input type="hidden" name="name" value={app.name} />
    </>
  );
  return (
    <div className={styles.actions}>
      <div className={styles.actionRow}>
        {app.status === "live" ? (
          <form action={action}>
            {hidden}
            <Button type="submit" name="intent" value="in-design" variant="secondary" size="sm" disabled={pending}>
              Mark as in design
            </Button>
          </form>
        ) : app.entryUrl ? (
          <form action={action}>
            {hidden}
            <Button type="submit" name="intent" value="live" variant="secondary" size="sm" disabled={pending}>
              Mark as live
            </Button>
          </form>
        ) : null}
        <Dialog.Root>
          <Dialog.Trigger render={<Button variant="ghost" size="sm" disabled={pending} />}>Remove</Dialog.Trigger>
          <Dialog.Popup
            title={`Remove ${app.name}?`}
            description="It leaves everyone’s home and the apps menu. You can register it again from its address."
            footer={
              <>
                <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
                <form action={action}>
                  {hidden}
                  <Button type="submit" name="intent" value="remove" variant="destructive">
                    Remove app
                  </Button>
                </form>
              </>
            }
          />
        </Dialog.Root>
      </div>
      <div aria-live="polite">
        {state.ok === false ? (
          <Alert kind="critical" title={state.message} />
        ) : state.ok ? (
          <span className="visually-hidden">{state.message}</span>
        ) : null}
      </div>
    </div>
  );
}
