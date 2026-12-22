"use client";

import { Badge, Button } from "@open-earth-foundation/gds-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { CopyButton } from "./CopyButton";
import {
  FIELD_BY_PATH,
  FIELDS,
  MANIFEST_JSON,
  MANIFEST_LINES,
  type ManifestField,
  type ManifestLine,
  REQUIRED_LABEL,
} from "./manifest-fields";
import s from "./manifest.module.css";

// The annotated ds-app.json. Hover over, focus or click a field and its
// explanation shows beside it. When the section first comes into view, the
// values fill in one field at a time (pause, play, replay); with reduced
// motion there is no animation and the manifest shows whole.

type Leaf = Extract<ManifestLine, { kind: "leaf" }>;
type Phase = "waiting" | "playing" | "paused" | "done";

const LEAVES = MANIFEST_LINES.filter((line): line is Leaf => line.kind === "leaf");
const LEAF_INDEX = new Map(LEAVES.map((leaf, index) => [leaf.path, index]));
/** The lines you can pick: every field, and the objects auth and records. */
const OPTIONS = MANIFEST_LINES.flatMap((line) => (line.kind === "leaf" || line.kind === "open" ? [line.path] : []));

/** Typing takes at most this long per value, and at least this long per character. */
const TYPE_BUDGET_MS = 700;
const TYPE_MIN_MS = 14;
/** How long each filled field stays highlighted before the next. */
const HOLD_MS = 1500;

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function ManifestExplorer() {
  // On the server, and with reduced motion, the manifest shows whole.
  const motionOk = useSyncExternalStore(
    subscribeMotion,
    () => !window.matchMedia(motionQuery).matches,
    () => false,
  );
  const [phase, setPhase] = useState<Phase>("waiting");
  const [step, setStep] = useState(0);
  const [chars, setChars] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [focusPath, setFocusPath] = useState(OPTIONS[0]);
  const cardId = useId();
  const root = useRef<HTMLDivElement>(null);
  const optionRefs = useRef(new Map<string, HTMLDivElement>());

  const animating = motionOk && phase !== "done";

  // Start filling in when the manifest first comes into view.
  useEffect(() => {
    if (!motionOk || phase !== "waiting" || !root.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setPhase((current) => (current === "waiting" ? "playing" : current));
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [motionOk, phase]);

  // One character, then the next field.
  useEffect(() => {
    if (!motionOk || phase !== "playing") return;
    const leaf = LEAVES[step];
    if (!leaf) return;
    const timer =
      chars < leaf.value.length
        ? setTimeout(() => setChars((n) => n + 1), Math.max(TYPE_MIN_MS, TYPE_BUDGET_MS / leaf.value.length))
        : setTimeout(() => {
            if (step + 1 >= LEAVES.length) {
              setPhase("done");
            } else {
              setStep(step + 1);
              setChars(0);
            }
          }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [motionOk, phase, step, chars]);

  const currentLeaf = animating && phase !== "waiting" ? LEAVES[step] : undefined;
  const shownPath = picked ?? currentLeaf?.path ?? null;
  const field = shownPath ? FIELD_BY_PATH.get(shownPath) : undefined;

  function valueOf(leaf: Leaf): string | null {
    if (!animating) return leaf.value;
    if (phase === "waiting") return null;
    const index = LEAF_INDEX.get(leaf.path) ?? 0;
    if (index < step) return leaf.value;
    if (index > step) return null;
    return leaf.value.slice(0, chars);
  }

  function pick(path: string) {
    setPicked(path);
    setFocusPath(path);
    // Someone is reading: show the whole manifest, not a half-filled one.
    // Pause stops it mid-way; Replay starts it again.
    if (phase === "playing" || phase === "waiting") setPhase("done");
  }

  // Only a pointer that really moves picks a field: content scrolling under a
  // still pointer doesn't.
  function onPointerMove(event: PointerEvent<HTMLDivElement>, path: string) {
    if (event.pointerType === "touch" || (!event.movementX && !event.movementY)) return;
    if (picked !== path) pick(path);
  }

  function play() {
    setPicked(null);
    if (phase === "done") {
      setStep(0);
      setChars(0);
    }
    setPhase("playing");
  }

  function replay() {
    setPicked(null);
    setStep(0);
    setChars(0);
    setPhase("playing");
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, path: string) {
    const index = OPTIONS.indexOf(path);
    const next =
      event.key === "ArrowDown"
        ? OPTIONS[Math.min(index + 1, OPTIONS.length - 1)]
        : event.key === "ArrowUp"
          ? OPTIONS[Math.max(index - 1, 0)]
          : event.key === "Home"
            ? OPTIONS[0]
            : event.key === "End"
              ? OPTIONS.at(-1)
              : undefined;
    if (!next) return;
    event.preventDefault();
    optionRefs.current.get(next)?.focus();
  }

  const optionProps = (path: string, label: string) => ({
    ref: (element: HTMLDivElement | null) => {
      if (element) optionRefs.current.set(path, element);
      else optionRefs.current.delete(path);
    },
    role: "option" as const,
    "aria-selected": shownPath === path,
    "aria-label": label,
    tabIndex: path === focusPath ? 0 : -1,
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => onPointerMove(event, path),
    onFocus: () => pick(path),
    onClick: () => pick(path),
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => onKeyDown(event, path),
  });

  const depth = (n: number) => ({ "--depth": n }) as CSSProperties;

  function stringValue(leaf: Leaf) {
    const value = valueOf(leaf);
    const typing = currentLeaf?.path === leaf.path && phase === "playing";
    return (
      <span className={s.str}>
        &quot;{value === null ? <span className={s.blank} /> : value}
        {typing ? <span className={s.caret} aria-hidden="true" /> : null}&quot;
      </span>
    );
  }

  const status =
    phase === "done" || !motionOk
      ? null
      : phase === "waiting"
        ? "Fills in when you scroll here"
        : `Field ${step + 1} of ${LEAVES.length}`;

  return (
    <div ref={root} className={s.explorer}>
      <div className={s.panel}>
        <div className={s.panelHead}>
          <span className={s.panelTitle}>ds-app.json</span>
          <div className={s.controls}>
            {motionOk ? (
              <>
                {status ? (
                  <span className={s.status} aria-live="off">
                    {status}
                  </span>
                ) : null}
                {phase === "playing" ? (
                  <Button size="sm" variant="secondary" className={s.control} onClick={() => setPhase("paused")}>
                    Pause
                  </Button>
                ) : phase === "done" ? (
                  <Button size="sm" variant="secondary" className={s.control} onClick={replay}>
                    Replay
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" className={s.control} onClick={play}>
                    {phase === "waiting" ? "Fill it in" : "Play"}
                  </Button>
                )}
                {phase !== "done" ? (
                  <Button size="sm" variant="tertiary" className={s.controlGhost} onClick={() => setPhase("done")}>
                    Show it all
                  </Button>
                ) : null}
              </>
            ) : null}
            <CopyButton text={MANIFEST_JSON} label="ds-app.json" />
          </div>
        </div>
        {motionOk ? (
          <div className={s.progress} aria-hidden="true">
            <span
              style={{ transform: `scaleX(${phase === "done" ? 1 : phase === "waiting" ? 0 : (step + (chars ? 1 : 0)) / LEAVES.length})` }}
            />
          </div>
        ) : null}
        <div className={s.code}>
          {/* The filled-in manifest, invisible, holds the panel at its final size: nothing below moves while it fills in. */}
          <div className={s.sizer} aria-hidden="true">
            {MANIFEST_LINES.map((line, index) => (
              <div
                key={index}
                className={line.kind === "leaf" || line.kind === "open" ? `${s.line} ${s.option}` : s.line}
                style={line.kind === "brace" ? undefined : depth(line.depth)}
              >
                {lineText(line)}
              </div>
            ))}
          </div>
          <div className={s.live}>
            <div className={s.line} aria-hidden="true">
              {"{"}
            </div>
            <div
              role="listbox"
              aria-label="Fields of ds-app.json. Choose one to see what it means."
              aria-describedby={cardId}
              className={s.lines}
            >
              {MANIFEST_LINES.map((line, index) => {
                if (line.kind === "brace") return null;
                if (line.kind === "close") {
                  return (
                    <div
                      key={`${line.path}-close`}
                      className={s.line}
                      style={depth(line.depth)}
                      data-selected={shownPath === line.path ? "" : undefined}
                      aria-hidden="true"
                    >
                      {"}"}
                      {line.comma ? "," : ""}
                    </div>
                  );
                }
                if (line.kind === "open") {
                  return (
                    <div
                      key={line.path}
                      className={`${s.line} ${s.option}`}
                      style={depth(line.depth)}
                      {...optionProps(line.path, `${line.path}: an object`)}
                    >
                      <span className={s.key}>&quot;{line.key}&quot;</span>: {"{"}
                    </div>
                  );
                }
                const value = valueOf(line);
                const label = `${line.path}: ${value ? value : "not filled in yet"}`;
                return (
                  <div
                    key={`${line.path}-${index}`}
                    className={`${s.line} ${s.option}`}
                    style={depth(line.depth)}
                    data-filled={value === line.value ? "" : undefined}
                    {...optionProps(line.path, label)}
                  >
                    {line.inline ? (
                      <>
                        <span className={s.key}>&quot;{line.inline}&quot;</span>: {"{ "}
                        <span className={s.key}>&quot;{line.key}&quot;</span>: {stringValue(line)}
                        {" }"}
                      </>
                    ) : (
                      <>
                        <span className={s.key}>&quot;{line.key}&quot;</span>: {stringValue(line)}
                      </>
                    )}
                    {line.comma ? "," : ""}
                  </div>
                );
              })}
            </div>
            <div className={s.line} aria-hidden="true">
              {"}"}
            </div>
          </div>
        </div>
        <p className={s.hint}>Use the arrow keys to move between fields.</p>
      </div>
      {/* Every card, invisible, holds the space for the longest: the page doesn't jump as the card changes. */}
      <div className={s.cardStack}>
        <FieldCard id={cardId} field={field} phase={motionOk ? phase : "done"} live={phase !== "playing"} />
        <div className={s.sizer} aria-hidden="true">
          <FieldCard field={undefined} phase="waiting" />
          <FieldCard field={undefined} phase="done" />
          {FIELDS.map((each) => (
            <FieldCard key={each.path} field={each} phase="done" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** One line of the filled-in manifest, as text. */
function lineText(line: ManifestLine): string {
  switch (line.kind) {
    case "brace":
      return line.text;
    case "open":
      return `"${line.key}": {`;
    case "close":
      return `}${line.comma ? "," : ""}`;
    case "leaf": {
      const pair = `"${line.key}": "${line.value}"`;
      return `${line.inline ? `"${line.inline}": { ${pair} }` : pair}${line.comma ? "," : ""}`;
    }
  }
}

function FieldCard({ id, field, phase, live }: { id?: string; field: ManifestField | undefined; phase: Phase; live?: boolean }) {
  const example = field ? MANIFEST_LINES.find((line): line is Leaf => line.kind === "leaf" && line.path === field.path) : undefined;
  return (
    <div id={id} className={s.card} aria-live={live === undefined ? undefined : live ? "polite" : "off"}>
      {field ? (
        <>
          <p className={s.cardEyebrow}>{field.writer === "you" ? "You fill it in" : "The SDK fills it in"}</p>
          <p className={s.cardPath}>
            <code>{field.path}</code>
          </p>
          <p className={s.cardBadges}>
            <Badge kind={field.required === "no" ? "neutral" : field.required === "yes" ? "info" : "warning"}>
              {REQUIRED_LABEL[field.required]}
            </Badge>
            {field.proposed ? <Badge kind="warning">Proposed</Badge> : null}
          </p>
          <p className={s.cardMeaning}>{field.meaning}</p>
          <dl className={s.cardFacts}>
            <div>
              <dt>Allowed</dt>
              <dd>{field.allowed}</dd>
            </div>
            {field.how ? (
              <div>
                <dt>How the SDK writes it</dt>
                <dd>{field.how}</dd>
              </div>
            ) : null}
            {example ? (
              <div>
                <dt>In this example</dt>
                <dd>
                  <code>&quot;{example.value}&quot;</code>
                </dd>
              </div>
            ) : null}
          </dl>
        </>
      ) : (
        <>
          <p className={s.cardEyebrow}>The manifest, field by field</p>
          <p className={s.cardMeaning}>
            {phase === "waiting"
              ? "Watch it fill in, one field at a time. Or pick any field to see what it means, whether it is required, and who writes it."
              : "Hover over, focus or click any field to see what it means, whether it is required, and who writes it: you, or the SDK."}
          </p>
        </>
      )}
    </div>
  );
}
