import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';

// What the specs share. They run against the demo that ./scripts/dev.sh starts.

export const SHELL = 'http://localhost:3000';
export const SHELL_API = 'http://localhost:3001';

/** The local test users in the root .env: the OEF admin, the city user and the developer. */
export type TestUser = 'ADMIN' | 'USER' | 'DEV';

const dotenv: Record<string, string> = Object.fromEntries(
  readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => /^DEMO_[A-Z]+_(EMAIL|PASSWORD)=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);

/** A test user's email and password: from the environment if set, else from the root .env. */
export function testUser(who: TestUser): { email: string; password: string } {
  const value = (key: string) => {
    const found = process.env[key] ?? dotenv[key];
    if (!found) throw new Error(`${key} isn't in the root .env. Run ./scripts/dev.sh first.`);
    return found;
  };
  return { email: value(`DEMO_${who}_EMAIL`), password: value(`DEMO_${who}_PASSWORD`) };
}

/** On a page with the shell's top bar: "Sign in", then the identity service's form. Ends on the home. */
export async function signIn(page: Page, who: TestUser): Promise<void> {
  const { email, password } = testUser(who);
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(`${SHELL}/home`);
}

/**
 * Opens the apps menu. A click that lands before the page has hydrated does
 * nothing, which happens when an app's dev server is still sending its scripts
 * (the first visit after a pause), so it clicks again until the menu is open.
 */
export async function openAppsMenu(page: Page): Promise<Locator> {
  const menu = page.getByRole('dialog', { name: 'Digital Service Apps' });
  await expect(async () => {
    if (!(await menu.isVisible())) await page.getByRole('button', { name: 'Digital Service apps' }).click();
    await expect(menu).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  return menu;
}

/** From inside an app: the apps menu, then "Back to your home". */
export async function goHome(page: Page): Promise<void> {
  await (await openAppsMenu(page)).getByRole('link', { name: 'Back to your home' }).click();
  await expect(page).toHaveURL(`${SHELL}/home`);
}
