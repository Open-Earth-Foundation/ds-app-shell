"use server";

import { redirect } from "next/navigation";
import { startViewAs } from "@/lib/api";
import { ds } from "@/lib/ds";

/** Starts viewing Digital Service as someone, then shows their home. */
export async function viewAs(formData: FormData): Promise<void> {
  const session = await ds.getSession();
  if (!session) redirect("/");
  const sub = String(formData.get("sub") ?? "");
  try {
    await startViewAs(session.accessToken, sub);
  } catch {
    redirect("/admin/people?failed=1");
  }
  redirect("/home");
}
