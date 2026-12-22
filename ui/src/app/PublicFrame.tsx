import { DsFrame } from "@open-earth-foundation/ds-app-sdk/react";
import { type ReactNode, Suspense } from "react";

// The frame of the public pages (the landing and /developers): the Digital
// Service ground, the public top bar with "Sign in", the content pane and the
// footer. The words are the Prototype Lab's (landing v1). Its Contact,
// Methodology and About links lead nowhere yet, so they are left out: on the
// Digital Service ground a dimmed link can't be read (GDS figma-parity, 16).

export const SIGN_IN = "/auth/login?returnTo=%2Fhome";

const LINKS = [{ label: "For app teams", href: "/developers" }];

/** The copyright year, cached: reading the clock while prerendering is an error with cacheComponents. */
async function thisYear() {
  "use cache";
  return new Date().getFullYear();
}

async function Copyright() {
  const year = await thisYear();
  return (
    <>
      © {year} Digital Service. All rights reserved. A service of Global Covenant of Mayors, supported by C40 Cities Climate
      Leadership Group.
    </>
  );
}

export function PublicFrame({ children, paneClassName }: { children: ReactNode; paneClassName?: string }) {
  return (
    <DsFrame
      homeUrl="/"
      apps={[]}
      user={null}
      links={LINKS}
      signInUrl={SIGN_IN}
      footerLinks={LINKS}
      footerCopyright={
        <Suspense fallback={null}>
          <Copyright />
        </Suspense>
      }
      paneClassName={paneClassName}
    >
      {children}
    </DsFrame>
  );
}
