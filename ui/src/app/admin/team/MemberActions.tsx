"use client";

import { Button, Dialog, Select } from "@open-earth-foundation/gds-react";
import { useActionState, useId, useState } from "react";
import { FormProblem } from "@/components/FormProblem";
import type { ActionState } from "@/lib/actions";
import type { PlanApp, Role } from "@/lib/api";
import { change, remove } from "./actions";
import { AppChoice } from "./AppChoice";
import styles from "./team.module.css";
import { ROLE_NAME, ROLE_TEXT } from "./words";

const initial: ActionState = { ok: null, message: "" };

/**
 * A person's row: "Change" (their role, and a City User's apps) and "Remove".
 * Each shows only when the API says the signed-in person may do it.
 */
export function MemberActions({
  member,
  scopeName,
  roles,
  canChangeRole,
  canSetApps,
  canRemove,
  apps,
}: {
  member: { assignmentId: string; name: string; role: Role; applications: PlanApp[] };
  scopeName: string;
  /** The roles it can be changed to, when the person may change roles. */
  roles: Role[];
  canChangeRole: boolean;
  canSetApps: boolean;
  canRemove: boolean;
  apps: { id: PlanApp; name: string }[];
}) {
  const [editing, setEditing] = useState(false);
  const [changed, changeAction, changing] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await change(previous, formData);
    if (result.ok) setEditing(false);
    return result;
  }, initial);
  const [removed, removeAction, removing] = useActionState(remove, initial);
  const [confirming, setConfirming] = useState(false);
  const [role, setRole] = useState<Role>(member.role);
  const [chosen, setChosen] = useState<PlanApp[]>(member.applications);
  const formId = useId();
  const editable = canChangeRole || (canSetApps && member.role === "city-user");

  if (!editable && !canRemove) return null;
  return (
    <div className={styles.rowActions}>
      <div className={styles.rowButtons}>
        {editable ? (
          <Dialog.Root
            open={editing}
            onOpenChange={(next) => {
              setEditing(next);
              if (next) {
                setRole(member.role);
                setChosen(member.applications);
              }
            }}
          >
            <Dialog.Trigger render={<Button variant="secondary" size="sm" aria-label={`Change ${member.name}’s access`} />}>
              Change
            </Dialog.Trigger>
            <Dialog.Popup
              size="dialog-md"
              title={`${member.name}’s access to ${scopeName}`}
              description={canChangeRole ? "Their role, and the apps a City User edits." : "The apps they edit. A Support Group Manager can change their role."}
              footer={
                <>
                  <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
                  <Button type="submit" form={formId} variant="primary" disabled={changing}>
                    Save
                  </Button>
                </>
              }
            >
              <form id={formId} action={changeAction} className={styles.dialogForm}>
                <input type="hidden" name="id" value={member.assignmentId} />
                <input type="hidden" name="name" value={member.name} />
                <input type="hidden" name="currentRole" value={member.role} />
                <input type="hidden" name="role" value={role} />
                <input type="hidden" name="setApps" value={canSetApps ? "yes" : "no"} />
                {canChangeRole && roles.length > 1 ? (
                  <Select<Role> label="Role" value={role} onValueChange={(value) => value && setRole(value)} description={ROLE_TEXT[role]}>
                    {roles.map((each) => (
                      <Select.Option key={each} value={each}>
                        {ROLE_NAME[each]}
                      </Select.Option>
                    ))}
                  </Select>
                ) : null}
                {role === "city-user" && canSetApps ? (
                  <AppChoice apps={apps} chosen={chosen} onChange={setChosen} legend="Apps they edit" />
                ) : null}
                {changed.ok === false ? <FormProblem state={changed} /> : null}
              </form>
            </Dialog.Popup>
          </Dialog.Root>
        ) : null}
        {canRemove ? (
          <Dialog.Root open={confirming} onOpenChange={setConfirming}>
            <Dialog.Trigger render={<Button variant="tertiary" size="sm" disabled={removing} aria-label={`Remove ${member.name}`} />}>
              Remove
            </Dialog.Trigger>
            <Dialog.Popup
              title={`Remove ${member.name} from ${scopeName}?`}
              description={`They stop being ${ROLE_NAME[member.role]} and lose access to ${scopeName}’s work. The change is logged, and they can be invited again.`}
              footer={
                <>
                  <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
                  {/* The dialog closes as it sends, so a failure shows in the row, not behind it. */}
                  <form action={removeAction} onSubmit={() => setConfirming(false)}>
                    <input type="hidden" name="id" value={member.assignmentId} />
                    <input type="hidden" name="name" value={member.name} />
                    <Button type="submit" variant="destructive">
                      Remove
                    </Button>
                  </form>
                </>
              }
            />
          </Dialog.Root>
        ) : null}
      </div>
      <div aria-live="polite">
        {changed.ok ? <span className={styles.said}>{changed.message}</span> : null}
        {removed.ok === false ? <FormProblem state={removed} /> : null}
      </div>
    </div>
  );
}
