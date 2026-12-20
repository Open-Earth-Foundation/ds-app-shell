import type { DsSession } from "@open-earth-foundation/ds-app-sdk";
import { DsTopBar } from "@open-earth-foundation/ds-app-sdk/react";
import type { ShellApp } from "@/lib/api";

/** The DS top bar on the shell's own pages. */
export function ShellTopBar({ session, apps }: { session: DsSession; apps: ShellApp[] }) {
  return (
    <DsTopBar
      homeUrl="/home"
      apps={apps.map(({ id, name, tagline, stage, status, entryUrl, icon }) => ({ id, name, tagline, stage, status, entryUrl, icon }))}
      user={{ name: session.user.name, email: session.user.email }}
    />
  );
}
