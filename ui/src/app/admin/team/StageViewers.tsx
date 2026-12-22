"use client";

import { Button, Select } from "@open-earth-foundation/gds-react";
import { useActionState, useState } from "react";
import { FormProblem } from "@/components/FormProblem";
import type { ActionState } from "@/lib/actions";
import type { CityTeam } from "@/lib/api";
import { stageViewer } from "./actions";
import styles from "./team.module.css";
import { onDay, personName } from "./words";

const initial: ActionState = { ok: null, message: "" };

/**
 * The Support Group Managers who see a city's stages. The city's City Managers
 * add them, from the Support Group Managers of the city's networks, and stop it.
 */
export function StageViewers({
  cityId,
  cityName,
  viewers,
  candidates,
  canManage,
}: {
  cityId: string;
  cityName: string;
  viewers: CityTeam["stageViewers"];
  candidates: CityTeam["stageViewerCandidates"];
  canManage: boolean;
}) {
  const [sub, setSub] = useState<string | null>(null);
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await stageViewer(previous, formData);
    if (result.ok && formData.get("intent") === "add") setSub(null);
    return result;
  }, initial);
  const chosen = candidates.find((candidate) => candidate.person.sub === sub);

  return (
    <>
      {viewers.length ? (
        <ul className={styles.people}>
          {viewers.map((viewer) => (
            <li key={viewer.person.sub}>
              <span className={styles.person}>
                <b>{personName(viewer.person)}</b>
                <span className={styles.hint}>
                  Support Group Manager{viewer.organisation ? `, ${viewer.organisation.name}` : ""} · since {onDay(viewer.addedAt)}
                  {viewer.addedBy ? `, by ${personName(viewer.addedBy)}` : ""}
                </span>
              </span>
              {canManage && viewer.person.sub ? (
                <form action={action}>
                  <input type="hidden" name="intent" value="remove" />
                  <input type="hidden" name="cityId" value={cityId} />
                  <input type="hidden" name="sub" value={viewer.person.sub} />
                  <input type="hidden" name="name" value={personName(viewer.person)} />
                  <Button
                    type="submit"
                    variant="tertiary"
                    size="sm"
                    disabled={pending}
                    aria-label={`Stop ${personName(viewer.person)} seeing the stages`}
                  >
                    Stop
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>No Support Group Manager sees {cityName}’s stages.</p>
      )}
      {!canManage ? (
        <p className={styles.hint}>Only {cityName}’s City Managers decide this.</p>
      ) : candidates.length === 0 ? (
        <p className={styles.hint}>Every Support Group Manager of {cityName}’s networks can see the stages already.</p>
      ) : (
        <form action={action} className={styles.addViewer}>
          <input type="hidden" name="intent" value="add" />
          <input type="hidden" name="cityId" value={cityId} />
          <input type="hidden" name="sub" value={sub ?? ""} />
          <input type="hidden" name="name" value={chosen ? personName(chosen.person) : ""} />
          <Select<string>
            label="Support Group Manager"
            placeholder="Choose someone"
            value={chosen ? sub : null}
            onValueChange={setSub}
            className={styles.viewerSelect}
          >
            {candidates.map((candidate) => (
              <Select.Option key={candidate.person.sub} value={candidate.person.sub!} meta={candidate.organisation.name}>
                {personName(candidate.person)}
              </Select.Option>
            ))}
          </Select>
          <Button type="submit" variant="secondary" disabled={pending || !chosen}>
            Let them see the stages
          </Button>
        </form>
      )}
      <div aria-live="polite">
        {state.ok ? <p className={styles.said}>{state.message}</p> : <FormProblem state={state} />}
      </div>
    </>
  );
}
