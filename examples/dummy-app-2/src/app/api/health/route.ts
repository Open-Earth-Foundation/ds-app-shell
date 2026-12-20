import { healthRoute } from "@open-earth-foundation/ds-app-sdk/next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = healthRoute(async () => {
  await db.query("SELECT 1");
});
