import { expect, type Page, test } from '@playwright/test';
import { SHELL, signIn, type TestUser } from './helpers';

// Teams and roles (/admin/team), the proposal for roles v1: the Tech Team
// invites someone to a city and withdraws it, changes a City User's apps and
// puts them back; the city's City Manager lets a Support Group Manager see the
// stages and stops it; someone with no role sees none. Leaves the teams as it
// found them, apart from the log, which keeps every change.
// Needs the example teams (api/src/db/seed-team.ts), where the City user of
// the root .env is a City Manager of Riverton.
// ROLES_SHOTS=<folder> also saves a screenshot of each screen there.
const shots = process.env.ROLES_SHOTS;
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true, animations: 'disabled' });
};
const INVITED = 'roles.e2e@example.org';

test('a city’s team: invitations, apps, who sees the stages, and the log', async ({ browser }) => {
  test.setTimeout(180_000);
  const pages: Page[] = [];
  const signedIn = async (who: TestUser): Promise<Page> => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    pages.push(page);
    await page.goto(SHELL);
    await signIn(page, who);
    return page;
  };
  const changes = (page: Page) => page.getByRole('region', { name: 'Changes' });
  /** The newest change in the log (row 0 is the header). Earlier runs' changes stay in the log. */
  const latest = (page: Page) => changes(page).getByRole('row').nth(1);
  const team = (page: Page) => page.getByRole('region', { name: 'Riverton’s team' });

  try {
    const admin = await signedIn('ADMIN');

    await test.step('The Tech Team finds the teams from the admin pages, marked as a proposal', async () => {
      await expect(admin.locator('#main').getByRole('link', { name: 'Teams and roles' })).toBeVisible();
      await admin.goto(`${SHELL}/admin/apps`);
      await admin.getByRole('navigation', { name: 'Tech Team' }).getByRole('link', { name: 'Teams and roles' }).click();
      await expect(admin.getByRole('heading', { level: 1, name: 'Teams and roles' })).toBeVisible();
      await expect(admin.getByText('Roles v1 starts in January.')).toBeVisible();
      await expect(admin.getByRole('heading', { name: 'Every city' })).toBeVisible();
      await shot(admin, 'roles-1-overview');
      await admin.getByRole('link', { name: /^Riverton/ }).first().click();
      await expect(admin.getByRole('heading', { level: 2, name: 'Riverton' })).toBeVisible();
      await expect(admin.getByText('C40 and GCoM both review. It is published when both approve.')).toBeVisible();
    });

    await test.step('It invites a City User with an app, then withdraws the invitation', async () => {
      const row = team(admin).getByRole('row', { name: new RegExp(INVITED.replaceAll('.', '\\.')) });
      // Left by an earlier run that stopped half way.
      if (await row.count()) await row.getByRole('button', { name: `Withdraw the invitation to ${INVITED}` }).click();
      await expect(row).toHaveCount(0);
      await admin.getByRole('button', { name: 'Invite someone' }).click();
      const dialog = admin.getByRole('dialog', { name: 'Invite someone to Riverton' });
      await dialog.getByLabel('Email address').fill(INVITED);
      await dialog.getByRole('checkbox', { name: 'Inventory' }).click();
      await shot(admin, 'roles-2-invite');
      await dialog.getByRole('button', { name: 'Send invitation' }).click();
      await expect(dialog).toBeHidden();
      await expect(admin.getByText(`${INVITED} is invited as City User.`)).toBeVisible();
      await expect(row.getByText('Invited', { exact: true })).toBeVisible();
      await expect(row.getByText('Inventory')).toBeVisible();
      await expect(latest(admin)).toContainText(`invited ${INVITED} as City User, to edit Inventory.`);

      // The same address can't be invited twice.
      await admin.getByRole('button', { name: 'Invite someone' }).click();
      await dialog.getByLabel('Email address').fill(INVITED);
      await dialog.getByRole('button', { name: 'Send invitation' }).click();
      await expect(dialog.getByText(`${INVITED} is invited to Riverton already.`, { exact: false })).toBeVisible();
      await dialog.getByRole('button', { name: 'Cancel' }).click();

      await row.getByRole('button', { name: `Withdraw the invitation to ${INVITED}` }).click();
      await expect(row).toHaveCount(0);
      await expect(latest(admin)).toContainText(`withdrew the invitation to ${INVITED} as City User.`);
    });

    await test.step('It changes a City User’s apps, and puts them back', async () => {
      const tomas = team(admin).getByRole('row', { name: /Tomás Herrera/ });
      const dialog = admin.getByRole('dialog', { name: 'Tomás Herrera’s access to Riverton' });
      const toggle = async () => {
        await tomas.getByRole('button', { name: 'Change Tomás Herrera’s access' }).click();
        await expect(dialog.getByRole('combobox', { name: 'Role' })).toBeVisible();
        await dialog.getByRole('checkbox', { name: 'Climate action plan' }).click();
        await dialog.getByRole('button', { name: 'Save' }).click();
        await expect(dialog).toBeHidden();
      };
      const had = await tomas.getByText('Climate action plan').count();
      await toggle();
      await expect(tomas.getByText('Climate action plan')).toHaveCount(had ? 0 : 1);
      await expect(latest(admin)).toContainText('Noor');
      await expect(latest(admin)).toContainText('changed Tomás Herrera’s apps');
      await toggle();
      await expect(tomas.getByText('Climate action plan')).toHaveCount(had);
    });

    await test.step('It adds a Support Group Manager to a network, then withdraws the invitation', async () => {
      await admin.getByRole('navigation', { name: 'Teams' }).getByRole('link', { name: /^C40/ }).click();
      await expect(admin.getByRole('heading', { level: 2, name: 'C40' })).toBeVisible();
      const staff = admin.getByRole('region', { name: 'C40’s staff' });
      const row = staff.getByRole('row', { name: /sgm\.e2e@example\.org/ });
      if (await row.count()) await row.getByRole('button', { name: 'Withdraw the invitation to sgm.e2e@example.org' }).click();
      await expect(row).toHaveCount(0);
      await admin.getByRole('button', { name: 'Invite someone' }).click();
      const dialog = admin.getByRole('dialog', { name: 'Invite someone to C40' });
      await expect(dialog.getByRole('combobox', { name: 'Role' })).toHaveText(/Support Group Manager/);
      await dialog.getByLabel('Email address').fill('sgm.e2e@example.org');
      await dialog.getByRole('button', { name: 'Send invitation' }).click();
      await expect(dialog).toBeHidden();
      await expect(row.getByText('Support Group Manager')).toBeVisible();
      await expect(latest(admin)).toContainText('invited sgm.e2e@example.org as Support Group Manager.');
      await row.getByRole('button', { name: 'Withdraw the invitation to sgm.e2e@example.org' }).click();
      await expect(row).toHaveCount(0);
    });

    const manager = await signedIn('USER');

    await test.step('A City Manager sees only their city, and decides who sees its stages', async () => {
      // Their home has the way in: they have a role in a city.
      await manager.locator('#main').getByRole('link', { name: 'Teams and roles' }).click();
      await expect(manager).toHaveURL(`${SHELL}/admin/team`);
      await expect(manager.getByRole('navigation', { name: 'Tech Team' })).toHaveCount(0);
      await expect(manager.getByRole('heading', { name: 'The cities you manage' })).toBeVisible();
      await expect(manager.getByRole('link', { name: /^Port Alder/ })).toHaveCount(0);
      await manager.getByRole('link', { name: /^Riverton/ }).first().click();
      await expect(manager.getByRole('button', { name: 'Invite someone' })).toBeVisible();

      // A City Manager chooses a City User's apps, but doesn't change roles.
      await manager.getByRole('button', { name: 'Change Tomás Herrera’s access' }).click();
      const dialog = manager.getByRole('dialog', { name: 'Tomás Herrera’s access to Riverton' });
      await expect(dialog.getByText('A Support Group Manager can change their role.')).toBeVisible();
      await expect(dialog.getByRole('combobox', { name: 'Role' })).toHaveCount(0);
      await dialog.getByRole('button', { name: 'Cancel' }).click();

      const stages = manager.getByRole('region', { name: 'Who sees Riverton’s stages' });
      await stages.getByRole('combobox', { name: 'Support Group Manager' }).click();
      await manager.getByRole('option', { name: /Lucas Moreau/ }).click();
      await stages.getByRole('button', { name: 'Let them see the stages' }).click();
      const lucas = stages.getByRole('listitem').filter({ hasText: 'Lucas Moreau' });
      await expect(lucas).toBeVisible();
      // Fatima Rahman saw them already: no one is left to add.
      await expect(stages.getByText('Every Support Group Manager of Riverton’s networks can see the stages already.')).toBeVisible();
      await expect(latest(manager)).toContainText('let Lucas Moreau (C40) see the stages.');
      await shot(manager, 'roles-3-city-manager');
      await stages.getByRole('button', { name: 'Stop Lucas Moreau seeing the stages' }).click();
      await expect(lucas).toHaveCount(0);
      await expect(stages.getByText('Lucas Moreau no longer sees the stages.')).toBeVisible();
      await expect(latest(manager)).toContainText('stopped Lucas Moreau seeing the stages.');
    });

    await test.step('A city that isn’t theirs answers as if it didn’t exist', async () => {
      await admin.goto(`${SHELL}/admin/team`);
      const portAlder = await admin.getByRole('link', { name: /^Port Alder/ }).first().getAttribute('href');
      await manager.goto(`${SHELL}${portAlder}`);
      await expect(manager.getByText('This city isn’t yours to manage')).toBeVisible();
      await expect(manager.getByRole('button', { name: 'Invite someone' })).toHaveCount(0);
    });

    await test.step('The Tech Team can’t decide who sees a city’s stages', async () => {
      await admin.goto(`${SHELL}/admin/team`);
      await admin.getByRole('link', { name: /^Riverton/ }).first().click();
      const stages = admin.getByRole('region', { name: 'Who sees Riverton’s stages' });
      await expect(stages.getByText('Only Riverton’s City Managers decide this.')).toBeVisible();
      await expect(stages.getByRole('button', { name: 'Let them see the stages' })).toHaveCount(0);
    });

    const developer = await signedIn('DEV');

    await test.step('Someone with no role sees no team', async () => {
      await expect(developer.locator('#main').getByRole('link', { name: 'Teams and roles' })).toHaveCount(0);
      await developer.goto(`${SHELL}/admin/team`);
      await expect(developer.getByText('You have no role in a city or a network yet.')).toBeVisible();
    });

    await test.step('Keyboard and tablet width', async () => {
      await admin.setViewportSize({ width: 768, height: 1024 });
      await admin.reload();
      await expect(admin.getByRole('heading', { level: 2, name: 'Riverton' })).toBeVisible();
      const overflow = await admin.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, 'the city page fits a tablet').toBeLessThanOrEqual(0);
      const table = admin.getByRole('table').first();
      expect(await table.evaluate((t) => t.scrollWidth - (t.parentElement?.clientWidth ?? 0))).toBeLessThanOrEqual(0);
      await shot(admin, 'roles-4-tablet');

      const riverton = admin.getByRole('navigation', { name: 'Teams' }).getByRole('link', { name: /^Riverton/ });
      await riverton.focus();
      await admin.keyboard.press('Shift+Tab');
      await admin.keyboard.press('Tab');
      await expect(riverton).toBeFocused();
      const outline = await admin.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
      expect(outline, 'the focused link shows it').not.toBe('none');
    });
  } finally {
    await Promise.all(pages.map((page) => page.context().close()));
  }
});
