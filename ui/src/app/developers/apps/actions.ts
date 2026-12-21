"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ApiError,
  deleteDeveloperApp,
  newDeveloperAppSecret,
  publishDeveloperApp,
  registerDeveloperApp,
  STAGES,
  type Stage,
} from "@/lib/api";
import { ds } from "@/lib/ds";

export interface FormState {
  ok: boolean | null;
  message: string;
  details?: string[];
  /** Shown once, after registering or making a new secret. */
  secret?: { clientId: string; secret: string; name: string };
}

async function accessToken(): Promise<string> {
  const session = await ds.getSession();
  if (!session) throw new ApiError(401, "Your session has ended. Sign in again.");
  return session.accessToken;
}

function failed(error: unknown): FormState {
  if (error instanceof ApiError) {
    const message = error.status === 401 ? "Your session has ended. Sign in again." : error.message;
    return { ok: false, message, details: error.details };
  }
  return { ok: false, message: "Something went wrong. Try again." };
}

/** An address the person typed, as an origin: http://localhost:3103. */
function origin(input: string): string | null {
  try {
    const url = new URL(input);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Registers the app's sign-in. The return addresses follow from the app's
 * address (<address>/auth/callback and <address>/), as the template expects,
 * plus any others the developer lists.
 */
export async function registerApp(_previous: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  const address = origin(String(formData.get("address") ?? "").trim());
  const description = String(formData.get("description") ?? "").trim();
  const logoUri = String(formData.get("logoUri") ?? "").trim();
  const others = String(formData.get("otherRedirectUris") ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!name) return { ok: false, message: "Enter the app’s name." };
  if (!address) return { ok: false, message: "Enter the app’s address, starting with http:// or https://." };
  try {
    const client = await registerDeveloperApp(await accessToken(), {
      name,
      ...(description ? { description } : {}),
      ...(logoUri ? { logoUri } : {}),
      redirectUris: [...new Set([`${address}/auth/callback`, `${address}/`, ...others])],
    });
    revalidatePath("/developers/apps");
    return {
      ok: true,
      message: `${name} is registered, in testing: only you can sign in to it.`,
      secret: { clientId: client.clientId, secret: client.secret, name },
    };
  } catch (error) {
    return failed(error);
  }
}

export async function makeNewSecret(_previous: FormState, formData: FormData): Promise<FormState> {
  const clientId = String(formData.get("clientId") ?? "");
  const name = String(formData.get("name") ?? clientId);
  try {
    const result = await newDeveloperAppSecret(await accessToken(), clientId);
    return {
      ok: true,
      message: `${name} has a new secret. The old one no longer works.`,
      secret: { clientId: result.clientId, secret: result.secret, name },
    };
  } catch (error) {
    return failed(error);
  }
}

export async function deleteApp(_previous: FormState, formData: FormData): Promise<FormState> {
  const clientId = String(formData.get("clientId") ?? "");
  const name = String(formData.get("name") ?? clientId);
  try {
    await deleteDeveloperApp(await accessToken(), clientId);
  } catch (error) {
    return failed(error);
  }
  revalidatePath("/developers/apps");
  revalidatePath("/home");
  redirect(`/developers/apps?deleted=${encodeURIComponent(name)}`);
}

export async function publishApp(_previous: FormState, formData: FormData): Promise<FormState> {
  const clientId = String(formData.get("clientId") ?? "");
  const appUrl = String(formData.get("appUrl") ?? "").trim();
  const stage = String(formData.get("stage") ?? "") as Stage;
  const organization = String(formData.get("organization") ?? "").trim();
  const purpose = String(formData.get("purpose") ?? "").trim();
  if (!origin(appUrl)) return { ok: false, message: "Enter the app’s address, starting with http:// or https://." };
  if (!STAGES.includes(stage)) return { ok: false, message: "Choose the step of the journey the app belongs to." };
  try {
    const result = await publishDeveloperApp(await accessToken(), clientId, {
      appUrl,
      stage,
      ...(organization ? { organization } : {}),
      ...(purpose ? { purpose } : {}),
    });
    revalidatePath("/developers/apps");
    revalidatePath("/admin/apps");
    revalidatePath("/home");
    return result.published
      ? { ok: true, message: `${result.request.appName} is on the home now, under ${result.request.stage}.` }
      : {
          ok: true,
          message: `${result.request.appName} is waiting for the Digital Service Tech Team. Their answer appears here.`,
        };
  } catch (error) {
    return failed(error);
  }
}
