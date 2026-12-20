"use server";

import { revalidatePath } from "next/cache";
import { saveRecord } from "@/lib/db";
import { ds } from "@/lib/ds";

export async function save(formData: FormData): Promise<void> {
  const session = await ds.getSession();
  if (!session) return;
  const value = String(formData.get("value") ?? "").trim().slice(0, 500);
  await saveRecord(session.user.sub, session.user.email, value);
  revalidatePath("/");
}
