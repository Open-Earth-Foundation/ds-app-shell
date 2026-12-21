import { useEffect, useState } from "react";

/**
 * Copies `text` to the clipboard. `copied` stays true for two seconds;
 * `status` says how it went, for a role="status" element.
 */
export function useCopy(text: string, label: string) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  const status = state === "copied" ? `${label} copied` : state === "failed" ? "Couldn’t copy. Select the text instead." : "";
  return { copied: state === "copied", status, copy };
}
