"use client";

import { Button, Dialog } from "@open-earth-foundation/gds-react";
import { useActionState, useState } from "react";
import { FormProblem } from "@/components/FormProblem";
import type { ActionState } from "@/lib/actions";
import type { ShellApp } from "@/lib/api";
import { updateApp } from "./actions";
import styles from "./admin.module.css";

const initial: ActionState = { ok: null, message: "" };

export function AppActions({ app }: { app: Pick<ShellApp, "id" | "name" | "status" | "entryUrl"> }) {
  const [state, action, pending] = useActionState(updateApp, initial);
  const [open, setOpen] = useState(false);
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
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger render={<Button variant="ghost" size="sm" disabled={pending} />}>Remove</Dialog.Trigger>
          <Dialog.Popup
            title={`Remove ${app.name}?`}
            description="It leaves everyone’s home and the apps menu. You can register it again from its address."
            footer={
              <>
                <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
                {/* The dialog closes as it sends, so a failure shows in the row, not behind the dialog. */}
                <form action={action} onSubmit={() => setOpen(false)}>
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
        {state.ok ? <span className="visually-hidden">{state.message}</span> : <FormProblem state={state} />}
      </div>
    </div>
  );
}
