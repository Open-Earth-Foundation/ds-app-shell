import type { ReactNode } from "react";
import styles from "./developers.module.css";

// A small syntax highlighter for the code on /developers. It runs on the
// server (the page is a server component), so it adds nothing to the browser.
// It colours keys, strings, numbers, keywords and comments; nothing more.

export type Lang = "json" | "bash" | "env" | "ts" | "yaml" | "sql" | "http" | "text";

type Kind = "key" | "str" | "num" | "kw" | "com";

const CLASS: Record<Kind, string> = {
  key: styles.tKey,
  str: styles.tStr,
  num: styles.tNum,
  kw: styles.tKw,
  com: styles.tCom,
};

// Each pattern's groups, in order, map to a kind. Group 0 is the whole match.
const RULES: Record<Exclude<Lang, "text">, { pattern: RegExp; kinds: (Kind | null)[] }> = {
  json: {
    pattern: /("(?:\\.|[^"\\])*")(?=\s*:)|("(?:\\.|[^"\\])*")|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b/g,
    kinds: ["key", "str", "num", "num"],
  },
  bash: {
    pattern: /(^\$ )|((?<=^|\s)#.*$)|("(?:\\.|[^"\\])*"|'[^']*')|((?<=\s)--?[a-zA-Z][\w-]*)|(\$[A-Z_][A-Z0-9_]*)/gm,
    kinds: ["com", "com", "str", "key", "num"],
  },
  env: {
    pattern: /(^#.*$)|(^[A-Z_][A-Z0-9_]*)(?==)/gm,
    kinds: ["com", "key"],
  },
  ts: {
    pattern:
      /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(import|export|from|const|let|function|return|await|async|as|type|satisfies|default|if|new|throw)\b/gm,
    kinds: ["com", "str", "kw"],
  },
  yaml: {
    pattern: /((?<=^|\s)#.*$)|(^\s*-?\s*[A-Za-z_][\w-]*)(?=:)/gm,
    kinds: ["com", "key"],
  },
  sql: {
    pattern:
      /(--.*$)|('(?:[^']|'')*')|\b(CREATE|TABLE|IF|NOT|EXISTS|PRIMARY|KEY|UNIQUE|REFERENCES|ON|DELETE|CASCADE|DEFAULT|NULL|SELECT|FROM|WHERE|AND|SUM)\b|\b(text|uuid|bigserial|jsonb|timestamptz|integer|numeric)\b/gm,
    kinds: ["com", "str", "kw", "num"],
  },
  http: {
    pattern: /(^(?:GET|POST|PATCH|PUT|DELETE)\b)|((?<=[?&])[a-z_]+(?==))|(^[A-Za-z-]+)(?=: )/gm,
    kinds: ["kw", "key", "key"],
  },
};

export function highlight(code: string, lang: Lang): ReactNode[] {
  if (lang === "text") return [code];
  const { pattern, kinds } = RULES[lang];
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const index = match.index ?? 0;
    const group = match.findIndex((value, i) => i > 0 && value !== undefined);
    const kind = group > 0 ? kinds[group - 1] : null;
    if (!kind || match[0] === "") continue;
    if (index > last) out.push(code.slice(last, index));
    out.push(
      <span key={index} className={CLASS[kind]}>
        {match[0]}
      </span>,
    );
    last = index + match[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}
