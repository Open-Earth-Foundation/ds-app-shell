import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

// Screenshots for docs/screenshots: SCREENSHOTS=1 npx playwright test screenshots
// Run ./scripts/dev.sh reset-demo before and after: it starts the admin's
// example inventory and registers Dummy app 2.
test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to take the screenshots.');
test.use({ viewport: { width: 1280, height: 800 } });

const env = Object.fromEntries(
  readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => /^DEMO_ADMIN_(EMAIL|PASSWORD)=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
const out = (name: string) => new URL(`../../docs/screenshots/${name}.png`, import.meta.url).pathname;
const goHome = async (page: Page) => {
  await page.getByRole('button', { name: 'Digital Service apps' }).click();
  await page.getByRole('link', { name: 'Back to your home' }).click();
  await expect(page).toHaveURL('http://localhost:3000/home');
};

test('screenshots of the walkthrough', async ({ page }) => {
  test.setTimeout(180_000);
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

  await page.locator('#main').getByRole('link', { name: /Dummy app/ }).click();
  await page.getByRole('button', { name: 'Start with the example inventory' }).click();
  await expect(page.getByRole('textbox', { name: 'Waste' })).toBeVisible();
  await page.screenshot({ path: out('5-dummy-app-draft'), fullPage: true });

  await page.getByRole('button', { name: 'Mark Ready to Report' }).click();
  await page.getByRole('dialog', { name: 'Mark Riverton 2026 inventory Ready to Report?' }).getByRole('button', { name: 'Mark Ready to Report' }).click();
  await expect(page.getByText('Riverton 2026 inventory is Ready to Report')).toBeVisible();
  await page.screenshot({ path: out('6-dummy-app-ready-to-report'), fullPage: true });

  await goHome(page);
  await page.goto('/admin/apps');
  await page.getByLabel('Address of the app').fill('http://localhost:3102');
  await page.getByRole('form', { name: 'Register an app' }).getByLabel('Step of the journey').selectOption('Monitor');
  await page.getByRole('button', { name: 'Register app' }).click();
  await expect(page.getByText(/is installed/)).toBeVisible();
  await page.screenshot({ path: out('7-admin-registered') });

  await page.goto('/home');
  await expect(page.getByRole('region', { name: 'From the data warehouse' }).getByText('Riverton 2026 inventory')).toBeVisible();
  await page.screenshot({ path: out('8-home-with-new-app'), fullPage: true });

  await page.getByRole('link', { name: /Dummy app 2/ }).click();
  await expect(page.getByText('Signed in with Digital Service')).toBeVisible();
  await page.screenshot({ path: out('9-new-app-signed-in') });

  await page.goto('/admin/people');
  await expect(page.getByRole('button', { name: 'View as Elena Vidal' })).toBeVisible();
  await page.screenshot({ path: out('10-view-as-people') });

  await page.getByRole('button', { name: 'View as Elena Vidal' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, Elena');
  await page.screenshot({ path: out('11-view-as-home') });

  await page.locator('#main').getByRole('link', { name: /An example app with example data/ }).click();
  await expect(page.getByRole('heading', { name: 'Riverton 2025 inventory' })).toBeVisible();
  await page.screenshot({ path: out('12-view-as-dummy-app') });

  await page.getByRole('link', { name: 'Stop viewing' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, OEF');

  await page.goto('/developers');
  await page.screenshot({ path: out('13-for-app-teams') });

  await page.goto('/home');
  await page.getByRole('button', { name: /account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Signing you out of Digital Service' })).toBeVisible();
  await page.screenshot({ path: out('14-signing-out') });
  await expect(page).toHaveURL('http://localhost:3000/', { timeout: 20_000 });
});
