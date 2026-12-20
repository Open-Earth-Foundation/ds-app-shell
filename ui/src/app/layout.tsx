import { dsThemeScript } from "@open-earth-foundation/ds-app-sdk";
import type { Metadata } from "next";
import "@open-earth-foundation/gds-tokens/css";
import "@open-earth-foundation/gds-react/styles.css";
import "@open-earth-foundation/ds-app-sdk/top-bar.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Digital Service", template: "%s · Digital Service" },
  description: "Digital Service for city climate teams",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script sets data-theme (light or dark, as chosen) before the
    // page paints, so React sees an attribute the server didn't render.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: dsThemeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
