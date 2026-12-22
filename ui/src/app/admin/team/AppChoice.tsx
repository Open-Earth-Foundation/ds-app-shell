"use client";

import { Checkbox } from "@open-earth-foundation/gds-react";
import type { PlanApp } from "@/lib/api";
import styles from "./team.module.css";

/**
 * The Plan apps a City User edits, as checkboxes. Each chosen app is sent as
 * an `applications` field. Report needs no choice: the city's team always sees it.
 */
export function AppChoice({
  apps,
  chosen,
  onChange,
  legend,
}: {
  apps: { id: PlanApp; name: string }[];
  chosen: PlanApp[];
  onChange: (apps: PlanApp[]) => void;
  legend: string;
}) {
  return (
    <fieldset className={styles.appChoice}>
      <legend>{legend}</legend>
      {apps.map((app) => (
        <Checkbox
          key={app.id}
          checked={chosen.includes(app.id)}
          onCheckedChange={(checked) =>
            onChange(checked ? [...chosen, app.id] : chosen.filter((id) => id !== app.id))
          }
        >
          {app.name}
        </Checkbox>
      ))}
      {chosen.map((id) => (
        <input key={id} type="hidden" name="applications" value={id} />
      ))}
      <p className={styles.hint}>Report needs no choice: everyone in the city’s team can view it.</p>
    </fieldset>
  );
}
