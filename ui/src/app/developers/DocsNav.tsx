"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import styles from "./developers.module.css";
import { type HttpMethod, Method } from "./Method";

export interface NavItem {
  id: string;
  label: string;
  /** For an endpoint: drawn as a method badge and a path. */
  method?: HttpMethod;
  proposed?: boolean;
  children?: NavItem[];
}

/** How far below the top of the window a section must reach to count as the one being read. */
const READING_LINE = 160;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * "On this page": the sections, with the one being read marked as you scroll.
 * A column beside the content on wide screens; a strip under the header on
 * narrow ones, where it keeps the current section in view.
 */
export function DocsNav({ items }: { items: NavItem[] }) {
  const [current, setCurrent] = useState(items[0]?.id ?? "");
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const ids = items.flatMap((item) => [item.id, ...(item.children ?? []).map((child) => child.id)]);
    let frame = 0;
    const update = () => {
      frame = 0;
      let next = ids[0] ?? "";
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= READING_LINE) next = id;
      }
      // At the very bottom the last sections may never reach the line: mark the last one.
      const scroller = document.scrollingElement ?? document.documentElement;
      if (window.innerHeight + window.scrollY >= scroller.scrollHeight - 4) next = ids.at(-1) ?? next;
      setCurrent(next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items]);

  // Keep the current section's link in view when the list scrolls (sideways in
  // the strip, which shows top-level sections only).
  useEffect(() => {
    const list = listRef.current;
    const link = list?.querySelector<HTMLElement>(":scope > li > a[data-in]");
    if (!list || !link) return;
    const behavior = reducedMotion() ? "auto" : "smooth";
    if (list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: link.offsetLeft - list.clientWidth / 2 + link.offsetWidth / 2, behavior });
    }
  }, [current]);

  function go(event: MouseEvent<HTMLAnchorElement>, id: string) {
    const target = document.getElementById(id);
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    // Move keyboard focus with the reader, as a plain anchor link would.
    target.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, "", `#${id}`);
  }

  const isIn = (item: NavItem) => item.id === current || Boolean(item.children?.some((child) => child.id === current));

  return (
    <nav className={styles.nav} aria-label="On this page">
      <p className={styles.navTitle} aria-hidden="true">
        On this page
      </p>
      <ol ref={listRef} className={styles.navList}>
        {items.map((item) => (
          <li key={item.id} className={styles.navItem}>
            <a
              href={`#${item.id}`}
              data-target={item.id}
              data-in={isIn(item) ? "" : undefined}
              aria-current={item.id === current ? "location" : undefined}
              onClick={(event) => go(event, item.id)}
            >
              <span>{item.label}</span>
              {item.proposed ? <span className={styles.navProposed}>Proposed</span> : null}
            </a>
            {item.children?.length ? (
              <ol className={styles.navSub}>
                {item.children.map((child) => (
                  <li key={child.id}>
                    <a
                      href={`#${child.id}`}
                      data-target={child.id}
                      aria-current={child.id === current ? "location" : undefined}
                      onClick={(event) => go(event, child.id)}
                    >
                      {child.method ? <Method method={child.method} /> : null}
                      <code>{child.label}</code>
                    </a>
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}
