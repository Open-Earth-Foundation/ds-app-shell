"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accessToken, type ActionState, failed, httpUrl } from "@/lib/actions";
import {
  deleteDeveloperApp,
  newDeveloperAppSecret,
  publishDeveloperApp,
  registerDeveloperApp,
  STAGES,
  type Stage,
} from "@/lib/api";

export interface FormState extends ActionState {
  /** Shown once, after registering or making a new secret. */
  secret?: { clientId: string; secret: string; name: string };
}

/** An address the person typed, as an origin: http://localhost:3103. */
function origin(input: string): string | null {
  return httpUrl(input)?.origin ?? null;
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
  // Once sent, the card has no form, and so no place for a message: say it at the top of the page.
  let outcome: string;
  try {
    const { published, request } = await publishDeveloperApp(await accessToken(), clientId, {
      appUrl,
      stage,
      ...(organization ? { organization } : {}),
      ...(purpose ? { purpose } : {}),
    });
    const name = encodeURIComponent(request.appName);
    outcome = published ? `published=${name}&stage=${encodeURIComponent(request.stage)}` : `sent=${name}`;
  } catch (error) {
    return failed(error);
  }
  revalidatePath("/developers/apps");
  revalidatePath("/admin/apps");
  revalidatePath("/home");
  redirect(`/developers/apps?${outcome}`);
}
