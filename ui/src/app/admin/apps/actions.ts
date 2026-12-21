"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ApiError,
  approveRequest,
  declineRequest,
  installApp,
  removeApp,
  setAppStage,
  setAppStatus,
  STAGES,
  type Stage,
  takeDownRequest,
} from "@/lib/api";
import { ds } from "@/lib/ds";

export interface ActionState {
  ok: boolean | null;
  message: string;
  details?: string[];
}

const WELL_KNOWN = "/.well-known/ds-app.json";

async function accessToken(): Promise<string> {
  const session = await ds.getSession();
  if (!session) throw new ApiError(401, "Your session has ended. Sign in again.");
  return session.accessToken;
}

function failed(error: unknown): ActionState {
  if (error instanceof ApiError) {
    const message = error.status === 401 ? "Your session has ended. Sign in again." : error.message;
    return { ok: false, message, details: error.details };
  }
  return { ok: false, message: "Something went wrong. Try again." };
}

function refreshPages() {
  revalidatePath("/admin/apps");
  revalidatePath("/home");
  revalidatePath("/developers/apps");
}

/** The app's address is enough: its manifest is at /.well-known/ds-app.json. */
function manifestAddress(input: string): string | null {
  try {
    const url = new URL(input);
    if (url.pathname === "/" || url.pathname === "") url.pathname = WELL_KNOWN;
    return url.href;
  } catch {
    return null;
  }
}

export async function registerApp(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const input = String(formData.get("manifestUrl") ?? "").trim();
  const manifestUrl = manifestAddress(input);
  if (!manifestUrl) return { ok: false, message: "Enter a full address, starting with http:// or https://." };
  const stage = String(formData.get("stage") ?? "") as Stage;
  if (!STAGES.includes(stage)) return { ok: false, message: "Choose the step of the journey the app belongs to." };
  try {
    const app = await installApp(await accessToken(), manifestUrl, stage);
    refreshPages();
    return { ok: true, message: `${app.name} is installed. It is on the home now, under ${app.stage}.` };
  } catch (error) {
    return failed(error);
  }
}

export async function updateApp(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? id);
  const intent = String(formData.get("intent") ?? "");

  if (intent === "remove") {
    try {
      await removeApp(await accessToken(), id);
    } catch (error) {
      return failed(error);
    }
    refreshPages();
    // The removed app's row is gone, and its message with it: say it at the top of the page.
    redirect(`/admin/apps?removed=${encodeURIComponent(name)}`);
  }

  if (intent === "live" || intent === "in-design") {
    try {
      await setAppStatus(await accessToken(), id, intent);
    } catch (error) {
      return failed(error);
    }
    refreshPages();
    return { ok: true, message: intent === "live" ? `${name} is live.` : `${name} is in design.` };
  }

  if (intent === "stage") {
    const stage = String(formData.get("stage") ?? "") as Stage;
    if (!STAGES.includes(stage)) return { ok: false, message: "Choose a step of the journey." };
    try {
      await setAppStage(await accessToken(), id, stage);
    } catch (error) {
      return failed(error);
    }
    refreshPages();
    return { ok: true, message: `${name} is under ${stage} now.` };
  }

  return { ok: false, message: "Unknown action." };
}

/** Approves a developer's request: the app goes on the home, and the developer is approved. */
export async function approveAppRequest(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "The app");
  const stage = String(formData.get("stage") ?? "") as Stage;
  if (!STAGES.includes(stage)) return { ok: false, message: "Choose the step of the journey." };
  try {
    await approveRequest(await accessToken(), id, stage);
  } catch (error) {
    return failed(error);
  }
  refreshPages();
  // The request leaves the queue, and its form with it: the answer goes on the page.
  redirect(`/admin/apps?approved=${encodeURIComponent(name)}&stage=${encodeURIComponent(stage)}`);
}

export async function declineAppRequest(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "The app");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) return { ok: false, message: "Say why, so the developer knows what to change." };
  try {
    await declineRequest(await accessToken(), id, reason);
  } catch (error) {
    return failed(error);
  }
  refreshPages();
  redirect(`/admin/apps?declined=${encodeURIComponent(name)}`);
}

/** Off the home, and back to testing: only its developer can sign in. */
export async function takeDownApp(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "The app");
  const reason = String(formData.get("reason") ?? "").trim();
  try {
    await takeDownRequest(await accessToken(), id, reason);
  } catch (error) {
    return failed(error);
  }
  refreshPages();
  redirect(`/admin/apps?taken-down=${encodeURIComponent(name)}`);
}
