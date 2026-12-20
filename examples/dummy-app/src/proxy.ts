import type { NextRequest } from "next/server";
import { ds } from "@/lib/ds";

/** Refreshes the access token; on a first visit, signs in silently with the DS session. */
export default function proxy(request: NextRequest) {
  // /api/records/* is for the data warehouse, which sends a key, not a person's session.
  return ds.proxy(request, {
    isProtected: (path) => !/^\/(auth|\.well-known|api|_next|favicon|icon)/.test(path),
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
