"use server";

import { revalidatePath } from "next/cache";
import { accessToken, type ActionState, failed } from "@/lib/actions";
import {
  addStageViewer,
  changeAssignment,
  type CityRole,
  inviteToCity,
  inviteToOrganisation,
  type OrganisationRole,
  PLAN_APPS,
  type PlanApp,
  removeAssignment,
  removeStageViewer,
  type Role,
  withdrawInvitation,
} from "@/lib/api";
import { ROLE_NAME } from "./words";

// The API checks every change against the caller's roles: these actions only
// read the form and say what happened.

const CITY_ROLES: CityRole[] = ["city-manager", "city-user"];
const ORGANISATION_ROLES: OrganisationRole[] = ["support-group-manager", "organisation-admin"];

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();
const appsOf = (formData: FormData): PlanApp[] =>
  formData.getAll("applications").filter((value): value is PlanApp => PLAN_APPS.includes(value as PlanApp));

function refresh() {
  revalidatePath("/admin/team", "layout");
}

export async function invite(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const email = text(formData, "email");
  const role = text(formData, "role") as Role;
  const scope = text(formData, "scope");
  const id = text(formData, "scopeId");
  if (!email) return { ok: false, message: "Enter their email address." };
  try {
    const token = await accessToken();
    if (scope === "city") {
      if (!CITY_ROLES.includes(role as CityRole)) return { ok: false, message: "Choose a role." };
      await inviteToCity(token, id, { email, role: role as CityRole, applications: role === "city-user" ? appsOf(formData) : [] });
    } else {
      if (!ORGANISATION_ROLES.includes(role as OrganisationRole)) return { ok: false, message: "Choose a role." };
      await inviteToOrganisation(token, id, { email, role: role as OrganisationRole });
    }
  } catch (error) {
    return failed(error);
  }
  refresh();
  return { ok: true, message: `${email} is invited as ${ROLE_NAME[role]}. The role is theirs when they next sign in with that address.` };
}

export async function withdraw(_previous: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await withdrawInvitation(await accessToken(), text(formData, "id"));
  } catch (error) {
    return failed(error);
  }
  refresh();
  return { ok: true, message: `The invitation to ${text(formData, "email")} is withdrawn.` };
}

export async function change(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const name = text(formData, "name");
  const role = text(formData, "role") as Role | "";
  const setApps = formData.get("setApps") === "yes";
  const input: { role?: Role; applications?: PlanApp[] } = {};
  if (role && role !== text(formData, "currentRole")) input.role = role;
  // Apps belong to a City User only: a City Manager has every app.
  if (setApps && (input.role ?? text(formData, "currentRole")) === "city-user") input.applications = appsOf(formData);
  if (!input.role && !input.applications) return { ok: true, message: "Nothing to change." };
  try {
    await changeAssignment(await accessToken(), text(formData, "id"), input);
  } catch (error) {
    return failed(error);
  }
  refresh();
  return { ok: true, message: input.role ? `${name} is ${ROLE_NAME[input.role]} now.` : `${name}’s apps are changed.` };
}

export async function remove(_previous: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await removeAssignment(await accessToken(), text(formData, "id"));
  } catch (error) {
    return failed(error);
  }
  refresh();
  return { ok: true, message: `${text(formData, "name")} is removed.` };
}

/** Lets a Support Group Manager see the city's stages (intent "add"), or stops it ("remove"). */
export async function stageViewer(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const sub = text(formData, "sub");
  const name = text(formData, "name") || "They";
  const cityId = text(formData, "cityId");
  const adding = formData.get("intent") === "add";
  if (!sub) return { ok: false, message: "Choose a Support Group Manager." };
  try {
    const token = await accessToken();
    if (adding) await addStageViewer(token, cityId, sub);
    else await removeStageViewer(token, cityId, sub);
  } catch (error) {
    return failed(error);
  }
  refresh();
  return { ok: true, message: adding ? `${name} can see the stages now.` : `${name} no longer sees the stages.` };
}
