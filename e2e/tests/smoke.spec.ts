import { expect, test } from '@playwright/test';
import { goHome, SHELL, signIn } from './helpers';

const DUMMY = 'http://localhost:3101/';

test('sign in once, see the warehouse figures and every app, open the Dummy app signed in, sign out everywhere', async ({ page }) => {
  // Landing → identity sign-in → home, as the city user
  await page.goto(SHELL);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Easy to use.');
  await signIn(page, 'USER');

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
  await expect(page).toHaveURL(DUMMY);
  await expect(page.locator('#main').getByText(/^With Digital Service, as /)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Riverton 2026 inventory' })).toBeVisible();
  await expect(page.getByText(/Sent to the data warehouse/).first()).toBeVisible();

  // The app's logo stays in the app; the apps menu goes home
  await page.getByRole('link', { name: /Dummy app, part of Digital Service/ }).click();
  await expect(page).toHaveURL(DUMMY);
  await goHome(page);

  // Sign out everywhere
  await page.getByRole('button', { name: /account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(`${SHELL}/`, { timeout: 20_000 });
  await page.goto(DUMMY);
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible();
});
