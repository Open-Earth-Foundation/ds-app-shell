"use client";

import { Alert, Button, Dialog, Select, TextField } from "@open-earth-foundation/gds-react";
import { useActionState, useId, useState } from "react";
import { FormProblem } from "@/components/FormProblem";
import type { ActionState } from "@/lib/actions";
import type { PlanApp, Role } from "@/lib/api";
import { invite } from "./actions";
import { AppChoice } from "./AppChoice";
import styles from "./team.module.css";
import { ROLE_NAME, ROLE_TEXT } from "./words";

const initial: ActionState = { ok: null, message: "" };

/** "Invite someone": an email, a role and, for a City User, the apps they edit. */
export function InviteDialog({
  scope,
  roles,
  apps,
}: {
  scope: { kind: "city" | "organisation"; id: string; name: string };
  roles: Role[];
  apps: { id: PlanApp; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  // Sent: close, and say so on the page (below the button).
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await invite(previous, formData);
    if (result.ok) setOpen(false);
    return result;
  }, initial);
  // A City User in a city, a Support Group Manager in a network: the most common invitations.
  const usual: Role = roles.includes("city-user") ? "city-user" : roles[0];
  const [role, setRole] = useState<Role>(usual);
  const [chosen, setChosen] = useState<PlanApp[]>([]);
  const formId = useId();

  return (
    <div className={styles.invite}>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setRole(usual);
            setChosen([]);
          }
        }}
      >
        <Dialog.Trigger render={<Button variant="primary" />}>Invite someone</Dialog.Trigger>
        <Dialog.Popup
          size="dialog-md"
          title={`Invite someone to ${scope.name}`}
          description="They get the role when they next sign in to Digital Service with this address. This local version sends no email."
          footer={
            <>
              <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
              <Button type="submit" form={formId} variant="primary" disabled={pending}>
                Send invitation
              </Button>
            </>
          }
        >
          <form id={formId} action={action} className={styles.dialogForm}>
            <input type="hidden" name="scope" value={scope.kind} />
            <input type="hidden" name="scopeId" value={scope.id} />
            <input type="hidden" name="role" value={role} />
            <TextField label="Email address" name="email" type="email" autoComplete="off" required />
            <Select<Role>
              label="Role"
              value={role}
              onValueChange={(value) => value && setRole(value)}
              description={ROLE_TEXT[role]}
            >
              {roles.map((each) => (
                <Select.Option key={each} value={each}>
                  {ROLE_NAME[each]}
                </Select.Option>
              ))}
            </Select>
            {role === "city-user" ? (
              <AppChoice apps={apps} chosen={chosen} onChange={setChosen} legend="Apps they edit" />
            ) : role === "city-manager" ? (
              <Alert kind="info" size="small" title="A City Manager has every app of the city." />
            ) : null}
            {state.ok === false ? <FormProblem state={state} /> : null}
          </form>
        </Dialog.Popup>
      </Dialog.Root>
      <div aria-live="polite" className={styles.said}>
        {state.ok ? state.message : null}
      </div>
    </div>
  );
}
