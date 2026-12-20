import { NextResponse, type NextRequest } from "next/server";
import { stopViewAs } from "@/lib/api";
import { ds } from "@/lib/ds";

/**
 * Stops viewing as someone and shows your own home. A link, so "Stop viewing"
 * works from every app's top bar. Stopping a view is harmless, so a GET is fine.
 */
export async function GET(request: NextRequest) {
  const session = await ds.getSession();
  if (!session) return NextResponse.redirect(new URL("/", request.url), 303);
  await stopViewAs(session.accessToken).catch(() => undefined);
  return NextResponse.redirect(new URL("/home", request.url), 303);
}
