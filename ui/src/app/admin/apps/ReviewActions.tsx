"use client";

import { Button, Dialog } from "@open-earth-foundation/gds-react";
import { useActionState, useId, useState } from "react";
import { FormProblem } from "@/components/FormProblem";
import type { ActionState } from "@/lib/actions";
import { STAGES, type Stage } from "@/lib/api";
import { approveAppRequest, declineAppRequest, takeDownApp } from "./actions";
import styles from "./admin.module.css";

const initial: ActionState = { ok: null, message: "" };

// Each action redirects when it succeeds, and the page says so at the top: only a failure shows here.

/** Approve, with the step of the journey, or decline with a reason. */
export function ReviewActions({ id, name, stage }: { id: string; name: string; stage: Stage }) {
  const [approved, approve, approving] = useActionState(approveAppRequest, initial);
  const [declined, decline, declining] = useActionState(declineAppRequest, initial);
  const [open, setOpen] = useState(false);
  const stageId = useId();
  const reasonId = useId();
  const busy = approving || declining;

  return (
    <div className={styles.review}>
      <div className={styles.reviewRow}>
        <form action={approve} className={styles.stepForm}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="name" value={name} />
          <label htmlFor={stageId} className="visually-hidden">
            Step of the journey for {name}
          </label>
          <select id={stageId} name="stage" defaultValue={stage}>
            {STAGES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" disabled={busy}>
            {approving ? "Approving…" : "Approve"}
          </Button>
        </form>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger render={<Button variant="tertiary" size="sm" disabled={busy} />}>Decline</Dialog.Trigger>
          <Dialog.Popup
            title={`Decline ${name}?`}
            description="The developer sees your reason on their apps page, and can ask again once it is fixed."
            footer={
              <>
                <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
                <Button type="submit" form={`${reasonId}-form`} variant="destructive">
                  Decline
                </Button>
              </>
            }
          >
            <form id={`${reasonId}-form`} action={decline} onSubmit={() => setOpen(false)} className={styles.reasonForm}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="name" value={name} />
              <label htmlFor={reasonId}>Why</label>
              <textarea id={reasonId} name="reason" rows={3} required maxLength={2000} />
            </form>
          </Dialog.Popup>
        </Dialog.Root>
      </div>
      <div aria-live="polite">
        <FormProblem state={approved.ok === false ? approved : declined} />
      </div>
    </div>
  );
}

/** Takes an app a developer put on the home off it again. */
export function TakeDown({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(takeDownApp, initial);
  const [open, setOpen] = useState(false);
  const reasonId = useId();
  return (
    <div className={styles.actions}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger render={<Button variant="tertiary" size="sm" disabled={pending} />}>Take down</Dialog.Trigger>
        <Dialog.Popup
          title={`Take ${name} off the home?`}
          description="It leaves everyone’s home and goes back to testing: only its developer can sign in. To be on the home again, it comes back to you."
          footer={
            <>
              <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
              <Button type="submit" form={`${reasonId}-form`} variant="destructive">
                Take down
              </Button>
            </>
          }
        >
          <form id={`${reasonId}-form`} action={action} onSubmit={() => setOpen(false)} className={styles.reasonForm}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="name" value={name} />
            <label htmlFor={reasonId}>Why (the developer sees it)</label>
            <textarea id={reasonId} name="reason" rows={3} maxLength={2000} />
          </form>
        </Dialog.Popup>
      </Dialog.Root>
      <div aria-live="polite">
        <FormProblem state={state} />
      </div>
    </div>
  );
}
