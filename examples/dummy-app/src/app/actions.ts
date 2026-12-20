"use server";

import { redirect } from "next/navigation";
import { createInventory, markReady, saveDraft } from "@/lib/db";
import { ds } from "@/lib/ds";
import { EXAMPLE_CITY, EXAMPLE_FIGURES, EXAMPLE_YEAR, SECTORS } from "@/lib/example";
import { notifyWarehouse } from "@/lib/records";

/** The signed-in person, or nothing: signed out, or an OEF admin viewing as someone (read only). */
async function writer() {
  const viewer = await ds.getViewer();
  return viewer && !viewer.readOnly ? viewer.user : null;
}

export async function startExample(): Promise<void> {
  const user = await writer();
  if (!user) redirect("/");
  const figures = EXAMPLE_FIGURES[EXAMPLE_YEAR];
  await createInventory(
    { sub: user.sub, email: user.email },
    EXAMPLE_CITY,
    EXAMPLE_YEAR,
    SECTORS.map((sector) => ({ ...sector, emissions: figures[sector.code] })),
  );
  redirect("/?done=started");
}

/** The figures from the form: whole tonnes, 0 or more. Null if one isn't. */
function figuresFrom(formData: FormData): Record<string, number> | null {
  const figures: Record<string, number> = {};
  for (const { code } of SECTORS) {
    const text = String(formData.get(code) ?? "").replace(/[\s,]/g, "");
    if (!/^\d{1,12}$/.test(text)) return null;
    figures[code] = Number(text);
  }
  return figures;
}

export async function saveInventory(formData: FormData): Promise<void> {
  const user = await writer();
  if (!user) redirect("/");
  const figures = figuresFrom(formData);
  if (!figures) redirect("/?error=figures");
  const saved = await saveDraft(user.sub, String(formData.get("id") ?? ""), figures);
  redirect(saved ? "/?done=saved" : "/?error=locked");
}

export async function makeReady(formData: FormData): Promise<void> {
  const user = await writer();
  if (!user) redirect("/");
  const figures = figuresFrom(formData);
  if (!figures) redirect("/?error=figures");
  const ready = await markReady(user.sub, String(formData.get("id") ?? ""), figures);
  if (!ready) redirect("/?error=locked");
  await notifyWarehouse();
  redirect("/?done=ready");
}
