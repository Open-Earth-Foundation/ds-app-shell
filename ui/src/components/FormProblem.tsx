import { Alert } from "@open-earth-foundation/gds-react";
import type { ActionState } from "@/lib/actions";

/** Why a form failed: the message, and one line per problem the API found. Nothing while it hasn't failed. */
export function FormProblem({ state }: { state: ActionState }) {
  if (state.ok !== false) return null;
  return (
    <Alert kind="critical" title={state.message}>
      {state.details?.length ? (
        <ul className="alert-details">
          {state.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      ) : null}
    </Alert>
  );
}
