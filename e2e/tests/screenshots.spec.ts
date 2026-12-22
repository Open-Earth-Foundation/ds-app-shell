import { expect, type Page, test } from '@playwright/test';
import { goHome, SHELL, testUser } from './helpers';

// Screenshots for docs/screenshots: SCREENSHOTS=1 npx playwright test screenshots
// Run ./scripts/dev.sh reset-demo before and after: it starts the admin's
// example inventory and registers Dummy app 2.
test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to take the screenshots.');
test.use({ viewport: { width: 1280, height: 800 } });

/**
 * Saves docs/screenshots/<name>.png. animations: 'disabled' finishes transitions
 * first (the apps menu sliding in), so no picture is taken half-way.
 */
const shot = (page: Page, name: string, fullPage = false) =>
  page.screenshot({
    path: new URL(`../../docs/screenshots/${name}.png`, import.meta.url).pathname,
    fullPage,
    animations: 'disabled',
  });

test('screenshots of the walkthrough', async ({ page }) => {
  test.setTimeout(180_000);
  const admin = testUser('ADMIN');
  await page.goto(SHELL);
  // Wait for the catalogue, not just the hero: the hero shows first, while the apps load.
  await expect(page.getByRole('heading', { level: 2, name: 'Plan.' })).toBeVisible();
  await expect(page.getByText('Nine focused apps')).toBeVisible();
  await shot(page, '1-landing');

  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(admin.email);
  await page.locator('input[type="password"]').fill(admin.password);
  await shot(page, '2-sign-in');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('All of Digital Service')).toBeVisible();
  await shot(page, '3-home', true);

  await page.getByRole('button', { name: 'Digital Service apps' }).click();
  await expect(page.getByRole('dialog', { name: 'Digital Service Apps' })).toBeVisible();
  await shot(page, '4-apps-menu');
  await page.keyboard.press('Escape');

  await page.locator('#main').getByRole('link', { name: /Dummy app/ }).click();
  await page.getByRole('button', { name: 'Start with the example inventory' }).click();
  await expect(page.getByRole('textbox', { name: 'Waste' })).toBeVisible();
  await shot(page, '5-dummy-app-draft', true);

  await page.getByRole('button', { name: 'Mark Ready to Report' }).click();
  await page.getByRole('dialog', { name: 'Mark Riverton 2026 inventory Ready to Report?' }).getByRole('button', { name: 'Mark Ready to Report' }).click();
  await expect(page.getByText('Riverton 2026 inventory is Ready to Report')).toBeVisible();
  await shot(page, '6-dummy-app-ready-to-report', true);

  await goHome(page);
  await page.goto(`${SHELL}/admin/apps`);
  await page.getByLabel('Address of the app').fill('http://localhost:3102');
  await page.getByRole('form', { name: 'Register an app' }).getByLabel('Step of the journey').selectOption('Monitor');
  await page.getByRole('button', { name: 'Register app' }).click();
  await expect(page.getByText(/is installed/)).toBeVisible();
  await shot(page, '7-admin-registered');

  await page.goto(`${SHELL}/home`);
  await expect(page.getByRole('region', { name: 'From the data warehouse' }).getByText('Riverton 2026 inventory')).toBeVisible();
  await shot(page, '8-home-with-new-app', true);

  await page.getByRole('link', { name: /Dummy app 2/ }).click();
  await expect(page.getByText('Signed in with Digital Service')).toBeVisible();
  await shot(page, '9-new-app-signed-in');

  await page.goto(`${SHELL}/admin/people`);
  await expect(page.getByRole('button', { name: 'View as Elena Vidal' })).toBeVisible();
  await shot(page, '10-view-as-people');

  await page.getByRole('button', { name: 'View as Elena Vidal' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, Elena');
  await shot(page, '11-view-as-home');

  await page.locator('#main').getByRole('link', { name: /An example app with example data/ }).click();
  await expect(page.getByRole('heading', { name: 'Riverton 2025 inventory' })).toBeVisible();
  await shot(page, '12-view-as-dummy-app');

  await page.getByRole('link', { name: 'Stop viewing' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, Noor');

  await page.goto(`${SHELL}/developers`);
  await shot(page, '13-for-app-teams');

  await page.goto(`${SHELL}/developers#existing-apps`);
  await expect(page.getByRole('heading', { level: 2, name: /Already have an app\?/ })).toBeInViewport();
  await shot(page, '15-existing-apps');

  await page.goto(`${SHELL}/admin/team`);
  await expect(page.getByRole('heading', { name: 'Every city' })).toBeVisible();
  await shot(page, '16-teams-and-roles');
  await page.getByRole('link', { name: /^Riverton/ }).first().click();
  await expect(page.getByRole('region', { name: 'Riverton’s team' })).toBeVisible();
  await shot(page, '17-city-team', true);

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto(`${SHELL}/home`);
  await expect(page.getByText('All of Digital Service')).toBeVisible();
  await shot(page, '18-home-tablet');
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto(`${SHELL}/home`);
  await page.getByRole('button', { name: /account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Signing you out of Digital Service' })).toBeVisible();
  await shot(page, '14-signing-out');
  await expect(page).toHaveURL(`${SHELL}/`, { timeout: 20_000 });
});
