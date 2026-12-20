import type { CSSProperties, ReactNode } from "react";
import styles from "./developers.module.css";

export interface SequenceStep {
  from: number;
  to: number;
  label: ReactNode;
  /** A reply: drawn dashed. */
  reply?: boolean;
}

/**
 * A sequence diagram in HTML: one column per participant, one row per message,
 * an arrow from the sender's column to the receiver's. It reads as an ordered
 * list ("From Browser to Your app: …") without the drawing.
 */
export function Sequence({ actors, steps, caption }: { actors: string[]; steps: SequenceStep[]; caption: string }) {
  const columns = { "--actors": actors.length } as CSSProperties;
  return (
    <figure className={styles.sequence} style={columns}>
      <figcaption className={styles.sequenceCaption}>{caption}</figcaption>
      <div className={styles.sequenceActors} aria-hidden="true">
        {actors.map((actor) => (
          <span key={actor}>{actor}</span>
        ))}
      </div>
      <ol className={styles.sequenceSteps}>
        {steps.map((step, index) => {
          const start = Math.min(step.from, step.to);
          const span = Math.abs(step.to - step.from) + 1;
          const style = { gridColumn: `${start + 1} / span ${span}`, "--span": span } as CSSProperties;
          return (
            <li key={index} className={styles.sequenceStep}>
              <div
                className={styles.sequenceArrow}
                data-direction={step.to > step.from ? "right" : "left"}
                data-reply={step.reply ? "" : undefined}
                style={style}
              >
                <span className={styles.sequenceLabel}>
                  <span className={styles.sequenceNumber} aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="visually-hidden">
                    From {actors[step.from]} to {actors[step.to]}:{" "}
                  </span>
                  {step.label}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
