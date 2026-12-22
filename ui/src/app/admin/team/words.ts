// What the team screens say: role names and what each role does, in the words
// of the MVP proposal for roles, permissions and stages (18 Dec 2026), and one
// sentence per change in the log.

import { type NetworkRef, type PersonRef, PLAN_APPS, type PlanApp, type Role, type ShellApp, type TeamChange } from "@/lib/api";

export const ROLE_NAME: Record<Role, string> = {
  "city-manager": "City Manager",
  "city-user": "City User",
  "support-group-manager": "Support Group Manager",
  "organisation-admin": "Organisation Admin",
};

/** What each role is for, under its name when choosing one. */
export const ROLE_TEXT: Record<Role, string> = {
  "city-manager":
    "The city lead. Everything a City User does, plus inviting users and choosing their apps, marking Ready to Report and submitting the report.",
  "city-user": "City staff, and consultants hired by the city. Edits the apps chosen for them, and can always view the city’s report.",
  "support-group-manager":
    "Staff of a network or a helpdesk who support a group of cities. Invites and manages users in those cities, and approves or returns reports.",
  "organisation-admin": "Everything a Support Group Manager does, plus setting up the organisation: cities, memberships and settings.",
};

const PLAN_APP_FALLBACK: Record<PlanApp, string> = { ghgi: "GHGI", crva: "CRVA", cap: "CAP" };

/** A Plan app's name as the App Registry has it (Inventory for ghgi…). */
export function appName(apps: Pick<ShellApp, "id" | "name">[], id: PlanApp): string {
  return apps.find((app) => app.id === id)?.name ?? PLAN_APP_FALLBACK[id];
}

/** Plan apps in the journey's order: Inventory, Risk assessment, Climate action plan. */
export const inOrder = (ids: PlanApp[]): PlanApp[] => [...ids].sort((a, b) => PLAN_APPS.indexOf(a) - PLAN_APPS.indexOf(b));

export const personName = (person: PersonRef | null): string => person?.name || person?.email || "Someone";

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
export const atTime = (iso: string) => `${when.format(new Date(iso))} UTC`;
export const onDay = (iso: string) => day.format(new Date(iso));

/**
 * How a city's work is reviewed, from the proposal's "stages by network" table:
 * it depends on the networks the city belongs to.
 */
export function howItReports(networks: NetworkRef[]): { label: string; text: string }[] {
  const names = networks.map((network) => network.name);
  const c40 = names.includes("C40");
  const gcom = names.includes("GCoM");
  const plan = c40
    ? "C40 reviews outside the app, as today: the City Manager downloads the product and sends it by email."
    : "No external step.";
  const report =
    c40 && gcom
      ? "C40 and GCoM both review. It is published when both approve."
      : c40
        ? "C40 reviews and approves."
        : gcom
          ? "An automatic CRF check on the inventory, which never blocks. GCoM reviews and approves."
          : "No external approval.";
  const ready =
    c40 || gcom
      ? "Marking a product Ready to Report confirms the Mayor’s approval."
      : "The city marks a product finished, with no Mayor’s approval.";
  return [
    { label: "Plan apps (GHGI, CRVA, CAP)", text: plan },
    { label: "Report, once submitted", text: report },
    { label: "Ready to Report", text: ready },
  ];
}

const list = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** One change in the log, as a sentence. */
export function changeSentence(change: TeamChange, apps: Pick<ShellApp, "id" | "name">[]): string {
  const actor = change.actor ? personName(change.actor) : "Digital Service";
  const subject = personName(change.subject);
  const detail = change.detail as { role?: Role; from?: unknown; to?: unknown; applications?: PlanApp[]; organisation?: string };
  const role = detail.role ? ROLE_NAME[detail.role] : "";
  const appList = (ids: unknown) => (Array.isArray(ids) ? list(inOrder(ids as PlanApp[]).map((id) => appName(apps, id))) : "");
  switch (change.action) {
    case "invited":
      return detail.applications?.length
        ? `${actor} invited ${subject} as ${role}, to edit ${appList(detail.applications)}.`
        : `${actor} invited ${subject} as ${role}.`;
    case "invitation-accepted":
      return `${subject} signed in and became ${role}.`;
    case "invitation-withdrawn":
      return `${actor} withdrew the invitation to ${subject} as ${role}.`;
    case "role-changed":
      return `${actor} changed ${subject} from ${ROLE_NAME[detail.from as Role] ?? detail.from} to ${ROLE_NAME[detail.to as Role] ?? detail.to}.`;
    case "apps-changed": {
      const to = appList(detail.to);
      return to ? `${actor} changed ${subject}’s apps to ${to}.` : `${actor} took ${subject}’s apps away: they can view the report only.`;
    }
    case "removed":
      return `${actor} removed ${subject}, who was ${role}.`;
    case "stage-viewer-added":
      return `${actor} let ${subject}${detail.organisation ? ` (${detail.organisation})` : ""} see the stages.`;
    case "stage-viewer-removed":
      return `${actor} stopped ${subject} seeing the stages.`;
    default:
      return `${actor}: ${change.action}, ${subject}.`;
  }
}
