"use server";

import { revalidatePath } from "next/cache";
import { saveRecord } from "@/lib/db";
import { ds } from "@/lib/ds";

export async function save(formData: FormData): Promise<void> {
  const viewer = await ds.getViewer();
  // Signed out, or an OEF admin viewing as someone (read only): save nothing.
  if (!viewer || viewer.readOnly) return;
  const value = String(formData.get("value") ?? "").trim().slice(0, 500);
  await saveRecord(viewer.user.sub, viewer.user.email, value);
  revalidatePath("/");
}
