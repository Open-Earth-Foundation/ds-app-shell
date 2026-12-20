import { DsTopBar } from "@open-earth-foundation/ds-app-sdk/react";
import type { PageViewer, ShellApp } from "@/lib/api";

/** The DS top bar on the shell's own pages, with the "Viewing as" banner when there is one. */
export function ShellTopBar({ viewer, apps }: { viewer: PageViewer; apps: ShellApp[] }) {
  return (
    <DsTopBar
      homeUrl="/home"
      apps={apps.map(({ id, name, tagline, stage, status, entryUrl, icon }) => ({ id, name, tagline, stage, status, entryUrl, icon }))}
      user={viewer.user}
      actor={viewer.actor}
      stopViewingUrl="/view-as/stop"
    />
  );
}
