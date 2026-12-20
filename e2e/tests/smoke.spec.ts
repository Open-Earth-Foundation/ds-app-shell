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

test('sign in once, see the warehouse figures and every app, open the Dummy app signed in, sign out everywhere', async ({ page }) => {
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
  for (const stage of ['Plan.', 'Implement.', 'Monitor.', 'Report.', 'Across the journey', 'Other']) {
    await expect(page.getByRole('heading', { level: 2, name: stage, exact: true })).toBeVisible();
  }
  // The city user's Ready to Report inventories, read from the warehouse's marts (demo data).
  const warehouse = page.getByRole('region', { name: 'From the data warehouse' });
  await expect(warehouse.getByText('Riverton 2026 inventory')).toBeVisible();
  await expect(warehouse.getByText('1,477,300')).toBeVisible();

  // Open the Dummy app: signed in without a sign-in page, with the user's own data
  await page.locator('#main').getByRole('link', { name: /Dummy app/ }).click();
  await expect(page).toHaveURL('http://localhost:3101/');
  await expect(page.locator('#main').getByText(/^With Digital Service, as /)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Riverton 2026 inventory' })).toBeVisible();
  await expect(page.getByText(/Sent to the data warehouse/).first()).toBeVisible();

  // The app's logo stays in the app; the apps menu goes home
  await page.getByRole('link', { name: /Dummy app, part of Digital Service/ }).click();
  await expect(page).toHaveURL('http://localhost:3101/');
  await page.getByRole('button', { name: 'Digital Service apps' }).click();
  await page.getByRole('link', { name: 'Back to your home' }).click();
  await expect(page).toHaveURL('http://localhost:3000/home');

  // Sign out everywhere
  await page.getByRole('button', { name: /account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('http://localhost:3000/', { timeout: 20_000 });
  await page.goto('http://localhost:3101/');
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible();
});
