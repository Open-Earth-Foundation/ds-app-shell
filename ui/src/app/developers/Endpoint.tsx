import type { ReactNode } from "react";
import { Status } from "./CodeBlock";
import styles from "./developers.module.css";
import { type HttpMethod, Method } from "./Method";

export interface Param {
  name: string;
  type: string;
  required?: boolean;
  description: ReactNode;
}

/**
 * One endpoint, as API references show it: the method and path, who may call
 * it, its parameters and errors on the left; request and response examples on
 * the right (stacked below on narrow screens).
 */
export function Endpoint({
  id,
  method,
  path,
  base,
  label,
  who,
  children,
  paramsTitle = "Body",
  params,
  errors,
  examples,
}: {
  id: string;
  method: HttpMethod;
  path: string;
  base: string;
  label?: string;
  who: ReactNode;
  children?: ReactNode;
  paramsTitle?: string;
  params?: Param[];
  errors?: { status: number; when: ReactNode }[];
  examples: ReactNode;
}) {
  return (
    <article id={id} className={styles.endpoint} aria-labelledby={`${id}-title`} tabIndex={-1}>
      <div className={styles.endpointText}>
        <div className={styles.endpointHead}>
          {label ? <p className={styles.endpointLabel}>{label}</p> : null}
          <h3 id={`${id}-title`} className={styles.endpointTitle}>
            <Method method={method} /> <code>{path}</code>
          </h3>
          <p className={styles.endpointUrl}>
            <code>
              {base}
              {path}
            </code>
          </p>
        </div>
        <dl className={styles.who}>
          <dt>Who can call it</dt>
          <dd>{who}</dd>
        </dl>
        {children}
        {params?.length ? (
          <div className={styles.block}>
            <h4>{paramsTitle}</h4>
            <dl className={styles.params}>
              {params.map((param) => (
                <div key={param.name} className={styles.param}>
                  <dt>
                    <code>{param.name}</code>
                    <span className={styles.paramType}>{param.type}</span>
                    <span className={param.required ? styles.paramRequired : styles.paramOptional}>
                      {param.required ? "required" : "optional"}
                    </span>
                  </dt>
                  <dd>{param.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
        {errors?.length ? (
          <div className={styles.block}>
            <h4>Errors</h4>
            <ul className={styles.errors}>
              {errors.map((error, index) => (
                <li key={`${error.status}-${index}`}>
                  <Status code={error.status} />
                  <span>{error.when}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <div className={styles.endpointCode}>{examples}</div>
    </article>
  );
}
