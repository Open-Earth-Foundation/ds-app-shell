// Settings from the environment (.env.local locally, written by scripts/dev.sh).
try {
  process.loadEnvFile(".env.local");
} catch {
  // No file: the environment has them, or the defaults below apply.
}

/** "dummy=key1,other=key2" → Map { dummy → key1, other → key2 } */
export function parseKeys(text: string): Map<string, string> {
  const keys = new Map<string, string>();
  for (const pair of text.split(",")) {
    const [app, ...rest] = pair.trim().split("=");
    const key = rest.join("=");
    if (app && key) keys.set(app, key);
  }
  return keys;
}

export const config = {
  port: Number(process.env.PORT ?? 3200),
  databaseUrl: process.env.DATABASE_URL ?? "postgres://warehouse:warehouse@localhost:5438/warehouse",
  shellApiUrl: (process.env.SHELL_API_URL ?? "http://localhost:3001").replace(/\/+$/, ""),
  appKeys: parseKeys(process.env.APP_RECORDS_KEYS ?? ""),
  pollSeconds: Number(process.env.POLL_SECONDS ?? 60),
};
