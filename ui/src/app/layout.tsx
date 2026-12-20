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
    // Light only, like GDS 1.0: GDS follows the device's dark setting unless data-theme says light.
    <html lang="en" data-theme="light">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
