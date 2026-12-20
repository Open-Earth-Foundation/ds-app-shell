import { manifestRoute } from "@open-earth-foundation/ds-app-sdk/next";
import { manifest } from "@/ds-app";

export const dynamic = "force-dynamic";

// What the App Shell reads when an OEF admin registers this app.
export const GET = manifestRoute(manifest);
