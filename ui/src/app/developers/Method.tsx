import styles from "./developers.module.css";

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** An HTTP method as a badge: GET, POST, PATCH, DELETE. */
export function Method({ method }: { method: HttpMethod }) {
  return (
    <span className={styles.method} data-method={method}>
      {method}
    </span>
  );
}
