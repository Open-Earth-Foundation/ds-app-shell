import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// The local test user that scripts/dev.sh creates (root .env).
function testUser(): { email: string; password: string } {
  const env = Object.fromEntries(
    readFileSync(new URL('../../.env', import.meta.url), 'utf8')
      .split('\n')
      .filter((line) => /^DEMO_USER_(EMAIL|PASSWORD)=/.test(line))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );
  return { email: process.env.DEMO_USER_EMAIL ?? env.DEMO_USER_EMAIL, password: process.env.DEMO_USER_PASSWORD ?? env.DEMO_USER_PASSWORD };
}

test('sign in once, see every app by journey, open Inventory signed in, sign out everywhere', async ({ page }) => {
  const user = testUser();

  // Landing → identity sign-in → home
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Easy to use.');
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(user.email);
  await page.locator('input[type="password"]').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL('http://localhost:3000/home');
  await expect(page.getByText('All of Digital Service')).toBeVisible();
  for (const stage of ['Plan.', 'Implement.', 'Monitor.', 'Report.', 'Across the journey']) {
    await expect(page.getByRole('heading', { level: 2, name: stage })).toBeVisible();
  }

  // Open Inventory: signed in without a sign-in page
  await page.getByRole('link', { name: /Inventory/ }).first().click();
  await expect(page).toHaveURL('http://localhost:3101/');
  await expect(page.getByText('Signed in with Digital Service')).toBeVisible();
  await expect(page.locator('#main').getByText(user.email)).toBeVisible();

  // Save a record in Inventory's own database and read it back
  const value = `Smoke test ${Date.now()}`;
  await page.getByLabel('Inventory name').fill(value);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`Saved`).filter({ hasText: value })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Inventory name')).toHaveValue(value);

  // Home in one click, then sign out everywhere
  await page.getByRole('link', { name: /Inventory, part of Digital Service/ }).click();
  await expect(page).toHaveURL('http://localhost:3000/home');
  await page.getByRole('button', { name: /account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('http://localhost:3000/', { timeout: 20_000 });

  await page.goto('http://localhost:3101/');
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible();
});
