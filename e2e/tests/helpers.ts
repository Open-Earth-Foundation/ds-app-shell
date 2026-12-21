import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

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

/** From inside an app: the apps menu, then "Back to your home". */
export async function goHome(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Digital Service apps' }).click();
  await page.getByRole('dialog', { name: 'Digital Service Apps' }).getByRole('link', { name: 'Back to your home' }).click();
  await expect(page).toHaveURL(`${SHELL}/home`);
}
