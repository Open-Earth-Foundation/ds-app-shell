import { redirect } from "next/navigation";
import { getMe, getTeam, listApps, pageViewer } from "@/lib/api";
import { ds } from "@/lib/ds";

/** What every team page needs: the session, who the page is for, the apps, and the caller's teams. */
export async function loadTeam() {
  const session = await ds.getSession();
  if (!session) redirect("/");
  const [apps, me, overview] = await Promise.all([
    listApps().catch(() => null),
    getMe(session.accessToken).catch(() => null),
    getTeam(session.accessToken).catch(() => null),
  ]);
  return { token: session.accessToken, viewer: pageViewer(me, session.user), apps: apps ?? [], overview };
}
