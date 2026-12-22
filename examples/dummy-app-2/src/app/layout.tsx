import { fetchDsCatalogue } from "@open-earth-foundation/ds-app-sdk";
import { DsFrame } from "@open-earth-foundation/ds-app-sdk/react";
import type { Metadata } from "next";
import "@open-earth-foundation/gds-tokens/css";
import "@open-earth-foundation/gds-tokens/fonts.css";
import "@open-earth-foundation/gds-react/styles.css";
import "@open-earth-foundation/ds-app-sdk/top-bar.css";
import "./globals.css";
import { APP } from "@/ds-app";
import { ds, shellUrl } from "@/lib/ds";

export const metadata: Metadata = {
  title: { default: `${APP.name} · Digital Service`, template: `%s · ${APP.name}` },
  description: APP.tagline,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The viewer is the signed-in person, or the person an OEF admin is viewing as.
  const [viewer, apps] = await Promise.all([ds.getViewer(), fetchDsCatalogue(process.env.DS_SHELL_API_URL)]);
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <DsFrame
          current={{ id: APP.id, name: APP.name, icon: APP.icon }}
          homeUrl={`${shellUrl}/home`}
          apps={apps}
          user={viewer ? { name: viewer.user.name, email: viewer.user.email } : null}
          actor={viewer?.actor}
          stopViewingUrl={ds.stopViewingUrl}
          paneClassName="page"
        >
          {children}
        </DsFrame>
      </body>
    </html>
  );
}
