import { snapshotsAfter } from "@/lib/db";
import { isWarehouse } from "@/lib/records";

export const dynamic = "force-dynamic";

/**
 * For the DS data warehouse only (it sends the records key): the snapshots of
 * Ready to Report inventories after ?after=<seq>, oldest first, at most 100.
 * Each has the values contracts/dummy-to-warehouse.yaml lists.
 */
export async function GET(request: Request) {
  if (!isWarehouse(request)) {
    return Response.json({ message: "This is for the Digital Service data warehouse." }, { status: 401 });
  }
  const after = Number(new URL(request.url).searchParams.get("after") ?? 0);
  if (!Number.isSafeInteger(after) || after < 0) {
    return Response.json({ message: "after must be a whole number, 0 or more." }, { status: 400 });
  }
  const data = await snapshotsAfter(after, 100);
  return Response.json({ data, next: data.at(-1)?.seq ?? after }, { headers: { "cache-control": "no-store" } });
}
