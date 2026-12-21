"use server";

import { redirect } from "next/navigation";
import { createInventory, markReady, saveDraft } from "@/lib/db";
import { ds } from "@/lib/ds";
import { EXAMPLE_CITY, EXAMPLE_FIGURES, EXAMPLE_YEAR, SECTORS } from "@/lib/example";
import { notifyWarehouse } from "@/lib/records";

// Every outcome opens the Inventory tab (?tab=inventory), where the person was working.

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
  redirect("/?tab=inventory&done=started");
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

/** The inventory the form is for. Null if the id isn't a UUID: then it can't be a draft of theirs. */
function inventoryId(formData: FormData): string | null {
  const id = String(formData.get("id") ?? "");
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

export async function saveInventory(formData: FormData): Promise<void> {
  const user = await writer();
  if (!user) redirect("/");
  const figures = figuresFrom(formData);
  if (!figures) redirect("/?tab=inventory&error=figures");
  const id = inventoryId(formData);
  const saved = id !== null && (await saveDraft(user.sub, id, figures));
  redirect(saved ? "/?tab=inventory&done=saved" : "/?tab=inventory&error=locked");
}

export async function makeReady(formData: FormData): Promise<void> {
  const user = await writer();
  if (!user) redirect("/");
  const figures = figuresFrom(formData);
  if (!figures) redirect("/?tab=inventory&error=figures");
  const id = inventoryId(formData);
  const ready = id !== null && (await markReady(user.sub, id, figures));
  if (!ready) redirect("/?tab=inventory&error=locked");
  await notifyWarehouse();
  redirect("/?tab=inventory&done=ready");
}
