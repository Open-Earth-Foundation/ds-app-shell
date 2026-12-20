import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Screenshots for docs/screenshots: SCREENSHOTS=1 npx playwright test screenshots
// It registers the example app; run ./scripts/dev.sh reset-demo afterwards.
test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to take the screenshots.');
test.use({ viewport: { width: 1280, height: 800 } });

const env = Object.fromEntries(
  readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => /^DEMO_ADMIN_(EMAIL|PASSWORD)=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
const out = (name: string) => new URL(`../../docs/screenshots/${name}.png`, import.meta.url).pathname;

test('screenshots of the walkthrough', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  // Wait for the catalogue, not just the hero: the hero shows first, while the apps load.
  await expect(page.getByRole('heading', { level: 2, name: 'Plan.' })).toBeVisible();
  await expect(page.getByText('Nine focused apps')).toBeVisible();
  await page.screenshot({ path: out('1-landing') });

  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(env.DEMO_ADMIN_EMAIL);
  await page.locator('input[type="password"]').fill(env.DEMO_ADMIN_PASSWORD);
  await page.screenshot({ path: out('2-sign-in') });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('All of Digital Service')).toBeVisible();
  await page.screenshot({ path: out('3-home'), fullPage: true });

  await page.getByRole('button', { name: 'Digital Service apps' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: out('4-apps-menu') });
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: /Inventory/ }).first().click();
  await expect(page.getByText('Signed in with Digital Service')).toBeVisible();
  await page.getByLabel('Inventory name').fill('Riverton 2026');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Saved .*Riverton 2026/)).toBeVisible();
  await page.screenshot({ path: out('5-inventory-signed-in') });

  await page.goto('http://localhost:3102/');
  await expect(page.getByText('Signed in with Digital Service')).toBeVisible();
  await page.screenshot({ path: out('6-risk-assessment-signed-in') });

  await page.goto('/admin/apps');
  await page.getByLabel('Address of the app').fill('http://localhost:3103');
  await page.getByRole('button', { name: 'Register app' }).click();
  await expect(page.getByText(/is installed/)).toBeVisible();
  await page.screenshot({ path: out('7-admin-registered') });

  await page.goto('/home');
  await page.getByRole('heading', { name: 'Across the journey' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: out('8-home-with-new-app') });

  await page.getByRole('link', { name: /Example app/ }).click();
  await expect(page.getByText('Signed in with Digital Service')).toBeVisible();
  await page.screenshot({ path: out('9-new-app-signed-in') });

  await page.goto('/admin/people');
  await expect(page.getByRole('button', { name: 'View as Elena Vidal' })).toBeVisible();
  await page.screenshot({ path: out('10-view-as-people') });

  await page.getByRole('button', { name: 'View as Elena Vidal' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, Elena');
  await page.screenshot({ path: out('11-view-as-home') });

  await page.locator('#main').getByRole('link', { name: /Inventory/ }).click();
  await expect(page.getByLabel('Inventory name')).toBeDisabled();
  await page.screenshot({ path: out('12-view-as-inventory') });

  await page.getByRole('link', { name: 'Stop viewing' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, OEF');

  await page.getByRole('button', { name: /account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('http://localhost:3000/', { timeout: 20_000 });
});
