"use client";

import { Button } from "@open-earth-foundation/gds-react";
import { useActionState } from "react";
import { FormProblem } from "@/components/FormProblem";
import type { ActionState } from "@/lib/actions";
import { withdraw } from "./actions";
import styles from "./team.module.css";

const initial: ActionState = { ok: null, message: "" };

/** "Withdraw" on an invitation that is still waiting. It can be sent again. */
export function InvitationActions({ id, email }: { id: string; email: string }) {
  const [state, action, pending] = useActionState(withdraw, initial);
  return (
    <div className={styles.rowActions}>
      <form action={action} className={styles.rowButtons}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="email" value={email} />
        <Button type="submit" variant="tertiary" size="sm" disabled={pending} aria-label={`Withdraw the invitation to ${email}`}>
          Withdraw
        </Button>
      </form>
      <div aria-live="polite">{state.ok === false ? <FormProblem state={state} /> : null}</div>
    </div>
  );
}
