import type { NextRequest } from "next/server";
import { ds } from "@/lib/ds";

/** Refreshes the access token; on a first visit, signs in silently with the DS session. */
export default function proxy(request: NextRequest) {
  return ds.proxy(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
