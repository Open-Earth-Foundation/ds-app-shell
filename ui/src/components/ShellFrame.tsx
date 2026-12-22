import { DsFrame } from "@open-earth-foundation/ds-app-sdk/react";
import type { ReactNode } from "react";
import type { PageViewer, ShellApp } from "@/lib/api";

const FOOTER_LINKS = [
  { label: "Your home", href: "/home" },
  { label: "For app teams", href: "/developers" },
];

/**
 * The frame of the shell's signed-in pages (GDS 1.0): the Digital Service
 * ground, the DS top bar with the "Viewing as" banner when there is one, and
 * the footer. The page goes in the content pane, <main id="main" class="page">.
 */
export function ShellFrame({ viewer, apps, children }: { viewer: PageViewer; apps: ShellApp[]; children: ReactNode }) {
  return (
    <DsFrame
      homeUrl="/home"
      apps={apps.map(({ id, name, tagline, stage, status, entryUrl, icon }) => ({ id, name, tagline, stage, status, entryUrl, icon }))}
      user={viewer.user}
      actor={viewer.actor}
      stopViewingUrl="/view-as/stop"
      footerLinks={FOOTER_LINKS}
      paneClassName="page"
    >
      {children}
    </DsFrame>
  );
}

/** While a signed-in page loads: the same frame, with no one in the bar yet. */
export function ShellLoading({ children }: { children: string }) {
  return (
    <DsFrame homeUrl="/home" apps={[]} user={null} footerLinks={FOOTER_LINKS} paneClassName="page">
      <p className="loading" role="status">
        {children}
      </p>
    </DsFrame>
  );
}
