"use client";

import styles from "./developers.module.css";
import { useCopy } from "./useCopy";

/** Copies a code example. Says "Copied" for two seconds, also to screen readers. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const { copied, status, copy } = useCopy(text, label);
  return (
    <>
      <button type="button" className={styles.copy} onClick={copy}>
        {copied ? "Copied" : "Copy"}
        <span className="visually-hidden"> {label}</span>
      </button>
      <span className="visually-hidden" role="status">
        {status}
      </span>
    </>
  );
}
