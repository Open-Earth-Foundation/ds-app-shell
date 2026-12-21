import { createDsNext } from "@open-earth-foundation/ds-app-sdk/next";

/** Sign in with DS. Reads the DS_* variables (see env.example). */
export const ds = createDsNext({ shellUrl: process.env.DS_SHELL_URL });

export const shellUrl = (process.env.DS_SHELL_URL ?? "http://localhost:3000").replace(/\/+$/, "");
