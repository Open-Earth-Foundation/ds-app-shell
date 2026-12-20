import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

// docs/demo-script.md, step by step, as the OEF admin from start to finish.
// Run ./scripts/dev.sh reset-demo before (and after: it leaves the admin's
// Inventory record behind).
const env = Object.fromEntries(
  readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => /^DEMO_(ADMIN|USER)_(EMAIL|PASSWORD)=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
const SHELL = 'http://localhost:3000';
const main = (page: Page) => page.locator('#main');
const goHome = async (page: Page, app: string) => {
  await page.getByRole('link', { name: `${app}, part of Digital Service. Go to your home` }).click();
  await expect(page).toHaveURL(`${SHELL}/home`);
};

test('the demo script works, step by step, as the OEF admin', async ({ page, request }) => {
  test.setTimeout(180_000);

  await test.step('Before: the example app is not registered yet', async () => {
    const apps = (await (await request.get('http://localhost:3001/apps')).json()).data as { id: string }[];
    expect(apps.map((app) => app.id), 'Run ./scripts/dev.sh reset-demo first').not.toContain('example');
  });

  await test.step('1. One sign-in', async () => {
    await page.goto(SHELL);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Easy to use.');
    await expect(page.getByText('Nine focused apps')).toBeVisible();
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
    await page.getByLabel('Email').fill(env.DEMO_ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(env.DEMO_ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(`${SHELL}/home`);
  });

  await test.step('2. The home: all of Digital Service', async () => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, OEF');
    for (const stage of ['Plan.', 'Implement.', 'Monitor.', 'Report.', 'Across the journey']) {
      await expect(page.getByRole('heading', { level: 2, name: stage })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: 'Manage apps' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'View as someone' })).toBeVisible();
    await page.getByRole('button', { name: 'Digital Service apps' }).click();
    await expect(page.getByRole('dialog', { name: 'Digital Service Apps' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  await test.step('3. Open an app, already signed in', async () => {
    await main(page).getByRole('link', { name: /Inventory/ }).click();
    await expect(page).toHaveURL('http://localhost:3101/');
    await expect(main(page).getByText('Signed in with Digital Service')).toBeVisible();
    await expect(main(page).getByText(env.DEMO_ADMIN_EMAIL)).toBeVisible();
    await page.getByLabel('Inventory name').fill('Riverton 2026');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(main(page).getByText('Saved').filter({ hasText: 'Riverton 2026' })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Inventory name')).toHaveValue('Riverton 2026');
    await goHome(page, 'Inventory');

    await main(page).getByRole('link', { name: /Risk assessment/ }).click();
    await expect(page).toHaveURL('http://localhost:3102/');
    await expect(main(page).getByText(env.DEMO_ADMIN_EMAIL)).toBeVisible();
    await goHome(page, 'Risk assessment');
  });

  await test.step('4. Admin: add an app by its address, change it, remove it', async () => {
    await page.getByRole('link', { name: 'Manage apps' }).click();
    await expect(page).toHaveURL(`${SHELL}/admin/apps`);
    await page.getByLabel('Address of the app').fill('http://localhost:3103');
    await page.getByRole('button', { name: 'Register app' }).click();
    await expect(page.getByText('Example app is installed. It is on the home now.')).toBeVisible();

    await main(page).getByRole('link', { name: 'Home' }).click();
    await main(page).getByRole('link', { name: /Example app/ }).click();
    await expect(page).toHaveURL('http://localhost:3103/');
    await expect(main(page).getByText(env.DEMO_ADMIN_EMAIL)).toBeVisible();
    await goHome(page, 'Example app');

    await page.getByRole('link', { name: 'Manage apps' }).click();
    const row = page.getByRole('row', { name: /Example app/ });
    await row.getByRole('button', { name: 'Mark as in design' }).click();
    await expect(row.getByRole('button', { name: 'Mark as live' })).toBeVisible();
    await main(page).getByRole('link', { name: 'Home' }).click();
    await expect(main(page).getByRole('link', { name: /Example app/ })).toHaveCount(0);
    await expect(main(page).getByText('Example app')).toBeVisible();

    await page.getByRole('link', { name: 'Manage apps' }).click();
    await page.getByRole('row', { name: /Example app/ }).getByRole('button', { name: 'Remove' }).click();
    await page.getByRole('dialog', { name: 'Remove Example app?' }).getByRole('button', { name: 'Remove app' }).click();
    await expect(page.getByText('Example app is removed. It is no longer on the home.')).toBeVisible();
    await main(page).getByRole('link', { name: 'Home' }).click();
    await expect(main(page).getByText('Example app')).toHaveCount(0);
  });

  await test.step('5. View as a city user', async () => {
    await page.getByRole('link', { name: 'View as someone' }).click();
    await expect(page).toHaveURL(`${SHELL}/admin/people`);
    await page.getByRole('button', { name: 'View as Elena Vidal' }).click();

    await expect(page).toHaveURL(`${SHELL}/home`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, Elena');
    await expect(page.getByRole('status').filter({ hasText: 'You are viewing Digital Service as Elena Vidal' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Manage apps' })).toHaveCount(0);

    await main(page).getByRole('link', { name: /Inventory/ }).click();
    await expect(page).toHaveURL('http://localhost:3101/');
    await expect(page.getByRole('status').filter({ hasText: 'Elena Vidal' })).toBeVisible();
    await expect(main(page).getByText(env.DEMO_USER_EMAIL)).toBeVisible();
    await expect(page.getByLabel('Inventory name')).toHaveValue('Riverton 2025 inventory');
    await expect(page.getByLabel('Inventory name')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
    await goHome(page, 'Inventory');

    await main(page).getByRole('link', { name: /Risk assessment/ }).click();
    await expect(page.getByLabel('Assessment name')).toHaveValue('Riverton heat and flood risk');

    await page.getByRole('link', { name: 'Stop viewing' }).click();
    await expect(page).toHaveURL(`${SHELL}/home`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, OEF');
    await expect(page.getByRole('status')).toHaveCount(0);
  });

  await test.step('6. Sign out everywhere', async () => {
    await page.getByRole('button', { name: /account/ }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(`${SHELL}/`, { timeout: 20_000 });
    await page.goto('http://localhost:3101/');
    await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible();
  });
});
