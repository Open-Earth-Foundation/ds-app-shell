import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

// docs/demo-script.md, step by step, as the OEF admin from start to finish.
// Run ./scripts/dev.sh reset-demo before (and after: it leaves the admin's
// example inventory and Dummy app 2's registration behind).
const env = Object.fromEntries(
  readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => /^DEMO_(ADMIN|USER)_(EMAIL|PASSWORD)=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
const SHELL = 'http://localhost:3000';
const DUMMY = 'http://localhost:3101/';
const DUMMY_2 = 'http://localhost:3102/';
const main = (page: Page) => page.locator('#main');
/** From inside an app: the apps menu, then "Back to your home". */
const goHome = async (page: Page) => {
  await page.getByRole('button', { name: 'Digital Service apps' }).click();
  await page.getByRole('dialog', { name: 'Digital Service Apps' }).getByRole('link', { name: 'Back to your home' }).click();
  await expect(page).toHaveURL(`${SHELL}/home`);
};
const warehouse = (page: Page) => page.getByRole('region', { name: 'From the data warehouse' });

test('the demo script works, step by step, as the OEF admin', async ({ page, request }) => {
  test.setTimeout(240_000);

  await test.step('Before: Dummy app 2 is not registered yet', async () => {
    const apps = (await (await request.get('http://localhost:3001/apps')).json()).data as { id: string }[];
    expect(apps.map((app) => app.id), 'Run ./scripts/dev.sh reset-demo first').not.toContain('dummy-2');
  });

  await test.step('1. One sign-in', async () => {
    await page.goto(SHELL);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Easy to use.');
    await expect(page.getByText('Nine focused apps')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Be part of Digital Service' })).toBeVisible();
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
    await page.getByLabel('Email').fill(env.DEMO_ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(env.DEMO_ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(`${SHELL}/home`);
  });

  await test.step('2. The home: all of Digital Service', async () => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, OEF');
    for (const stage of ['Plan.', 'Implement.', 'Monitor.', 'Report.', 'Across the journey', 'Other']) {
      await expect(page.getByRole('heading', { level: 2, name: stage, exact: true })).toBeVisible();
    }
    await expect(main(page).getByText('Inventory', { exact: true })).toBeVisible();
    await expect(main(page).getByRole('link', { name: /Inventory/ })).toHaveCount(0);
    await expect(warehouse(page)).toHaveCount(0); // nothing Ready to Report yet: no warehouse block
    await expect(page.getByRole('link', { name: 'Manage apps' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'View as someone' })).toBeVisible();
    await page.getByRole('button', { name: 'Digital Service apps' }).click();
    await expect(page.getByRole('dialog', { name: 'Digital Service Apps' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    // Light only, like GDS 1.0, even on a device set to dark.
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const surface = () =>
      page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--gds-color-surface-base').trim());
    expect(await surface()).not.toBe('#111111');
    await page.emulateMedia({ colorScheme: 'light' });
  });

  await test.step('3. Dummy app: signed in already, an inventory made Ready to Report', async () => {
    await main(page).getByRole('link', { name: /Dummy app/ }).click();
    await expect(page).toHaveURL(DUMMY);
    await expect(main(page).getByText('Riverton is a simulated city from the Prototype Lab')).toBeVisible();
    await expect(main(page).getByText(/^With Digital Service, as /)).toBeVisible();

    await page.getByRole('button', { name: 'Start with the example inventory' }).click();
    await expect(page.getByText('The example inventory is ready to work on')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Waste' })).toHaveValue('199300');
    await page.getByRole('textbox', { name: 'Waste' }).fill('190000');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByText('Draft saved')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Waste' })).toHaveValue('190000');

    await page.getByRole('button', { name: 'Mark Ready to Report' }).click();
    // The app asks first: Ready to Report locks the inventory.
    await page.getByRole('dialog', { name: 'Mark Riverton 2026 inventory Ready to Report?' }).getByRole('button', { name: 'Mark Ready to Report' }).click();
    await expect(page.getByText('Riverton 2026 inventory is Ready to Report')).toBeVisible();
    await expect(page.getByText('the data warehouse has it')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Waste' })).toHaveCount(0);
    await expect(main(page).getByRole('cell', { name: '190,000' })).toBeVisible();

    // The app's own logo is the app's start page, not the Digital Service home.
    await page.getByRole('link', { name: 'Dummy app, part of Digital Service. Start page of Dummy app' }).click();
    await expect(page).toHaveURL(DUMMY);
    await goHome(page);
    await expect(warehouse(page).getByText('Riverton 2026 inventory')).toBeVisible();
    await expect(warehouse(page).getByText('1,468,000')).toBeVisible();
  });

  await test.step('4. Admin: register Dummy app 2 under the step you choose, move it, change it, remove it', async () => {
    await page.getByRole('link', { name: 'Manage apps' }).click();
    await expect(page).toHaveURL(`${SHELL}/admin/apps`);
    await page.getByLabel('Address of the app').fill('http://localhost:3102');
    await page.getByRole('form', { name: 'Register an app' }).getByLabel('Step of the journey').selectOption('Monitor');
    await page.getByRole('button', { name: 'Register app' }).click();
    await expect(page.getByText('Dummy app 2 is installed. It is on the home now, under Monitor.')).toBeVisible();

    await main(page).getByRole('link', { name: 'Home' }).click();
    const monitor = main(page).getByRole('region', { name: 'Monitor.' });
    await monitor.getByRole('link', { name: /Dummy app 2/ }).click();
    await expect(page).toHaveURL(DUMMY_2);
    await expect(main(page).getByText('Signed in with Digital Service')).toBeVisible();
    await expect(main(page).getByText(env.DEMO_ADMIN_EMAIL)).toBeVisible();
    await goHome(page);

    await page.getByRole('link', { name: 'Manage apps' }).click();
    const row = page.getByRole('row', { name: /Dummy app 2/ });
    await expect(row.getByRole('button', { name: 'Move Dummy app 2' })).toBeDisabled();
    await row.getByLabel('Step of the journey for Dummy app 2').selectOption('Plan');
    await row.getByRole('button', { name: 'Move Dummy app 2' }).click();
    await expect(row.getByText('Dummy app 2 is under Plan now.')).toBeVisible();
    await expect(row.getByRole('button', { name: 'Move Dummy app 2' })).toBeDisabled();
    await main(page).getByRole('link', { name: 'Home' }).click();
    await expect(main(page).getByRole('region', { name: 'Plan.' }).getByRole('link', { name: /Dummy app 2/ })).toBeVisible();
    await expect(main(page).getByRole('region', { name: 'Monitor.' }).getByText('Dummy app 2')).toHaveCount(0);

    await page.getByRole('link', { name: 'Manage apps' }).click();
    await row.getByRole('button', { name: 'Mark as in design' }).click();
    await expect(row.getByRole('button', { name: 'Mark as live' })).toBeVisible();
    await main(page).getByRole('link', { name: 'Home' }).click();
    await expect(main(page).getByRole('link', { name: /Dummy app 2/ })).toHaveCount(0);
    await expect(main(page).getByText('Dummy app 2')).toBeVisible();

    await page.getByRole('link', { name: 'Manage apps' }).click();
    await page.getByRole('row', { name: /Dummy app 2/ }).getByRole('button', { name: 'Remove' }).click();
    await page.getByRole('dialog', { name: 'Remove Dummy app 2?' }).getByRole('button', { name: 'Remove app' }).click();
    await expect(page.getByText('Dummy app 2 is removed. It is no longer on the home.')).toBeVisible();
    await main(page).getByRole('link', { name: 'Home' }).click();
    await expect(main(page).getByText('Dummy app 2')).toHaveCount(0);
  });

  await test.step('5. View as a city user', async () => {
    await page.getByRole('link', { name: 'View as someone' }).click();
    await expect(page).toHaveURL(`${SHELL}/admin/people`);
    await page.getByRole('button', { name: 'View as Elena Vidal' }).click();

    await expect(page).toHaveURL(`${SHELL}/home`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, Elena');
    await expect(page.getByRole('status').filter({ hasText: 'You are viewing Digital Service as Elena Vidal' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Manage apps' })).toHaveCount(0);
    await expect(warehouse(page).getByText('1,477,300')).toBeVisible();
    await expect(warehouse(page).getByText('−2.4 % vs 2025')).toBeVisible();
    await expect(warehouse(page).getByText('1,468,000')).toHaveCount(0);

    await main(page).getByRole('link', { name: /Dummy app/ }).click();
    await expect(page).toHaveURL(DUMMY);
    await expect(page.getByRole('status').filter({ hasText: 'Elena Vidal' })).toBeVisible();
    await expect(main(page).getByText('is viewing as Elena Vidal, read only')).toBeVisible();
    await expect(main(page).getByRole('heading', { name: 'Riverton 2025 inventory' })).toBeVisible();
    // Read only: nothing that changes data (buttons that only show things, like Chart or Table, stay).
    await expect(main(page).getByRole('button', { name: /Start with the example inventory|Save draft|Mark Ready to Report/ })).toHaveCount(0);

    await page.getByRole('link', { name: 'Stop viewing' }).click();
    await expect(page).toHaveURL(`${SHELL}/home`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, OEF');
    await expect(page.getByRole('status')).toHaveCount(0);
  });

  await test.step('6. Sign out everywhere', async () => {
    await page.getByRole('button', { name: /account/ }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(`${SHELL}/`, { timeout: 20_000 });
    await page.goto(DUMMY);
    await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible();
  });
});
