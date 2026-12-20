import type { ReactNode } from "react";
import { CopyButton } from "./CopyButton";
import styles from "./developers.module.css";
import { highlight, type Lang } from "./highlight";

/**
 * A code example: a title bar with a Copy button, then the code. Long lines
 * wrap, so the block never scrolls sideways. `copy` replaces what the button
 * copies (a terminal example copies the command, not the prompt and output).
 */
export function CodeBlock({
  title,
  code,
  lang = "text",
  copy,
  badge,
}: {
  title: string;
  code: string;
  lang?: Lang;
  copy?: string;
  /** Before the title, e.g. a status code. */
  badge?: ReactNode;
}) {
  return (
    <figure className={styles.code}>
      <figcaption className={styles.codeHead}>
        <span className={styles.codeTitle}>
          {badge}
          {title}
        </span>
        <CopyButton text={copy ?? code} label={title} />
      </figcaption>
      <pre className={styles.codeBody}>
        <code>{highlight(code, lang)}</code>
      </pre>
    </figure>
  );
}

/** A status code: green for success, red for an error. */
export function Status({ code }: { code: number }) {
  return <span className={code < 400 ? styles.statusOk : styles.statusError}>{code}</span>;
}
