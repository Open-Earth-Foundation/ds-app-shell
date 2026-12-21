"use client";

import { Alert } from "@open-earth-foundation/gds-react";
import { useEffect, useId, useState } from "react";
import styles from "./apps.module.css";

/** A value to copy, read only. Says "Copied" for two seconds, also to screen readers. */
export function CopyField({ label, value, secret = false }: { label: string; value: string; secret?: boolean }) {
  const id = useId();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className={styles.copyField}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.copyRow}>
        <input
          id={id}
          readOnly
          value={value}
          className={secret ? `${styles.copyInput} ${styles.secretInput}` : styles.copyInput}
          onFocus={(event) => event.currentTarget.select()}
          spellCheck={false}
        />
        <button type="button" className={styles.copyButton} onClick={copy}>
          {state === "copied" ? "Copied" : "Copy"}
          <span className="visually-hidden"> {label}</span>
        </button>
      </div>
      <span className="visually-hidden" role="status">
        {state === "copied" ? `${label} copied` : state === "failed" ? "Couldn’t copy. Select the text instead." : ""}
      </span>
    </div>
  );
}

/** The client ID and its secret, right after they are made. The secret isn't shown again. */
export function SecretOnce({ clientId, secret, issuer }: { clientId: string; secret: string; issuer: string }) {
  return (
    <div className={styles.secretOnce}>
      <Alert kind="warning" title="Copy the secret now. It isn’t shown again.">
        Keep it in your app’s <code>.env.local</code> as <code>DS_OIDC_CLIENT_SECRET</code>, never in git. Share it only
        through 1Password, never Slack or email. If it is lost, make a new one.
      </Alert>
      <CopyField label="Client ID (DS_OIDC_CLIENT_ID)" value={clientId} />
      <CopyField label="Client secret (DS_OIDC_CLIENT_SECRET)" value={secret} secret />
      <CopyField label="Sign-in service (DS_OIDC_ISSUER)" value={issuer} />
    </div>
  );
}
