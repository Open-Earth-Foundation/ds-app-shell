import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

// Developers register their own apps (/developers/apps), and the Tech Team
// reviews them (/admin/apps). Needs the identity service from the branch
// pablo/ds-sign-in (IDENTITY_BUILD_CONTEXT in .env).
// Run ./scripts/dev.sh reset-demo before and after.
const env = Object.fromEntries(
  readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => /^DEMO_(ADMIN|USER|DEV)_(EMAIL|PASSWORD)=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
const SHELL = 'http://localhost:3000';
const API = 'http://localhost:3001';
const PARTNER = 'http://localhost:3103';
/** A second app of the developer's, served by this test: only its manifest and health check. */
const SECOND = 'http://localhost:3104';
const shots = process.env.SELF_SERVICE_SHOTS;

type Person = 'ADMIN' | 'USER' | 'DEV';
async function signedIn(browser: Browser, who: Person): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await page.goto(SHELL);
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(env[`DEMO_${who}_EMAIL`]);
  await page.locator('input[type="password"]').fill(env[`DEMO_${who}_PASSWORD`]);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(`${SHELL}/home`);
  return page;
}
const appCard = (page: Page, name: string) => page.getByRole('article', { name });
const homeAppIds = async (page: Page) =>
  ((await (await page.request.get(`${API}/apps`)).json()).data as { id: string }[]).map((app) => app.id);
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
};
/** Sign in to an app from its own page (the identity service already knows the person). */
async function signInToApp(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.getByRole('link', { name: 'Sign in with Digital Service' }).click();
}
async function publish(card: Locator, address: string, stage: string, first?: { organization: string; purpose: string }) {
  await card.getByLabel('Address of the app').fill(address);
  await card.getByLabel(/Step of the journey/).selectOption(stage);
  if (first) {
    await card.getByLabel('Who is behind the app').fill(first.organization);
    await card.getByLabel(/What it does for cities/).fill(first.purpose);
    await card.getByRole('button', { name: 'Ask the Tech Team' }).click();
  } else {
    await card.getByRole('button', { name: 'Publish' }).click();
  }
}

test('a developer registers an app, the Tech Team approves it, then the developer publishes on their own', async ({ browser }) => {
  test.setTimeout(240_000);
  let second: Server | undefined;

  try {
    const dev = await signedIn(browser, 'DEV');

    await test.step('Before: the partner app is in testing and not on the home', async () => {
      expect(await homeAppIds(dev), 'Run ./scripts/dev.sh reset-demo first').not.toContain('tree-tracker');
      await dev.goto(`${SHELL}/developers`);
      await dev.getByRole('main').getByRole('link', { name: 'Register your app' }).first().click();
      await expect(dev).toHaveURL(`${SHELL}/developers/apps`);
      await expect(dev.getByRole('heading', { level: 1, name: 'Your apps' })).toBeVisible();
      const card = appCard(dev, 'Tree planting tracker (example)');
      await expect(card.getByText('Not on the home')).toBeVisible();
      await expect(card.getByText('Testing: only you can sign in')).toBeVisible();
      await expect(dev.getByText('You are an approved developer')).toHaveCount(0);
      await shot(dev, 'ss1-your-apps');
    });

    const elena = await signedIn(browser, 'USER');
    await test.step('In testing, only the developer can sign in to it', async () => {
      await signInToApp(elena, PARTNER);
      await expect(elena).toHaveURL(`${PARTNER}/?signin=cancelled`);
      await expect(elena.getByText('You didn’t sign in')).toBeVisible();

      await signInToApp(dev, PARTNER);
      await dev.getByRole('button', { name: 'Allow' }).click(); // not a Tech Team app: it asks first
      await expect(dev).toHaveURL(`${PARTNER}/`);
      await expect(dev.getByText('Sign in to continue')).toHaveCount(0);
    });

    await test.step('The developer asks to put it on the home', async () => {
      await dev.goto(`${SHELL}/developers/apps`);
      const card = appCard(dev, 'Tree planting tracker (example)');
      await publish(card, PARTNER, 'Implement', {
        organization: 'Example partner',
        purpose: 'Cities plan street trees and record each planting.',
      });
      await expect(card.getByText('Waiting for the Tech Team')).toBeVisible();
      await expect(card.getByText(/Sent to the Digital Service Tech Team on/)).toBeVisible();
      expect(await homeAppIds(dev)).not.toContain('tree-tracker');
    });

    const admin = await signedIn(browser, 'ADMIN');
    await test.step('The Tech Team approves it: on the home, everyone may sign in, the developer is approved', async () => {
      await admin.goto(`${SHELL}/admin/apps`);
      const waiting = admin.getByRole('region', { name: /Waiting for review/ });
      await expect(waiting.getByText('Tree planting tracker (example)').first()).toBeVisible();
      await expect(waiting.getByText('Example partner', { exact: true })).toBeVisible();
      await shot(admin, 'ss2-review');
      await waiting.getByLabel('Step of the journey for Tree planting tracker (example)').selectOption('Implement');
      await waiting.getByRole('button', { name: 'Approve' }).click();
      await expect(admin.getByText(/Tree planting tracker \(example\) is on the home/)).toBeVisible();
      await expect(admin.getByRole('region', { name: 'Put on the home by developers' }).getByText('Tree planting tracker (example)')).toBeVisible();
      expect(await homeAppIds(admin)).toContain('tree-tracker');

      await signInToApp(elena, PARTNER);
      await elena.getByRole('button', { name: 'Allow' }).click();
      await expect(elena).toHaveURL(`${PARTNER}/`);
      await expect(elena.getByText('Sign in to continue')).toHaveCount(0);
    });

    let secondClientId = '';
    await test.step('The approved developer registers a second app and gets its secret once', async () => {
      await dev.goto(`${SHELL}/developers/apps`);
      await expect(dev.getByText('You are an approved developer')).toBeVisible();
      const card = appCard(dev, 'Tree planting tracker (example)');
      await expect(card.getByText('On the home, under Implement')).toBeVisible();
      await expect(card.getByText('Everyone can sign in')).toBeVisible();

      const form = dev.getByRole('region', { name: 'Register an app' });
      await form.getByLabel('Name').fill('Second app (test)');
      await form.getByLabel('Address of the app').fill(SECOND);
      await form.getByRole('button', { name: /Register/ }).click();
      await expect(form.getByText('Copy the secret now. It isn’t shown again.')).toBeVisible();
      secondClientId = await form.getByLabel('Client ID (DS_OIDC_CLIENT_ID)').inputValue();
      expect(secondClientId).toMatch(/^[A-Za-z0-9_-]{2,64}$/);
      expect((await form.getByLabel('Client secret (DS_OIDC_CLIENT_SECRET)').inputValue()).length).toBeGreaterThanOrEqual(32);
      await shot(dev, 'ss3-secret-once');
      await dev.reload();
      await expect(dev.getByText('Copy the secret now. It isn’t shown again.')).toHaveCount(0);
      await expect(appCard(dev, 'Second app (test)').getByText('Testing: only you can sign in')).toBeVisible();
    });

    await test.step('Digital Service refuses a manifest that names another client', async () => {
      const card = appCard(dev, 'Second app (test)');
      await publish(card, 'http://localhost:3102', 'Plan'); // Dummy app 2: its manifest names dummy-app-2
      await expect(card.getByText(new RegExp(`Set DS_OIDC_CLIENT_ID to ${secondClientId}`))).toBeVisible();
      expect(await homeAppIds(dev)).not.toContain('dummy-2');
    });

    await test.step('The approved developer publishes it: on the home at once', async () => {
      second = await serveManifest(secondClientId);
      const card = appCard(dev, 'Second app (test)');
      await publish(card, SECOND, 'Plan');
      await expect(card.getByText('On the home, under Plan')).toBeVisible();
      await expect(card.getByText('Everyone can sign in')).toBeVisible();
      expect(await homeAppIds(dev)).toContain('second-app-test');
    });

    await test.step('The Tech Team takes it down: off the home, back in testing', async () => {
      await admin.goto(`${SHELL}/admin/apps`);
      const published = admin.getByRole('region', { name: 'Put on the home by developers' });
      await published.getByRole('listitem').filter({ hasText: 'Second app (test)' }).getByRole('button', { name: 'Take down' }).click();
      const dialog = admin.getByRole('dialog', { name: 'Take Second app (test) off the home?' });
      await dialog.getByLabel(/Why/).fill('Its address answers with an error.');
      await dialog.getByRole('button', { name: 'Take down' }).click();
      await expect(admin.getByText(/Second app \(test\) is off the home/)).toBeVisible();
      expect(await homeAppIds(admin)).not.toContain('second-app-test');

      await dev.goto(`${SHELL}/developers/apps`);
      const card = appCard(dev, 'Second app (test)');
      await expect(card.getByText('Taken down', { exact: true })).toBeVisible();
      await expect(card.getByText('Its address answers with an error.')).toBeVisible();
      await expect(card.getByText('Testing: only you can sign in')).toBeVisible();
    });

    await test.step('Taken down, it goes back to review; the Tech Team declines it with a reason', async () => {
      const card = appCard(dev, 'Second app (test)');
      await expect(card.getByRole('button', { name: 'Publish' })).toHaveCount(0);
      await publish(card, SECOND, 'Plan', { organization: 'Example partner', purpose: 'A test.' });
      await expect(card.getByText('Waiting for the Tech Team')).toBeVisible();

      await admin.goto(`${SHELL}/admin/apps`);
      const request = admin.getByRole('region', { name: /Waiting for review/ }).getByRole('listitem').filter({ hasText: 'Second app (test)' });
      await request.getByRole('button', { name: 'Decline' }).click();
      const dialog = admin.getByRole('dialog', { name: 'Decline Second app (test)?' });
      await dialog.getByLabel('Why').fill('Fix the error first.');
      await dialog.getByRole('button', { name: 'Decline' }).click();
      await expect(admin.getByText(/Second app \(test\) is declined/)).toBeVisible();

      await dev.goto(`${SHELL}/developers/apps`);
      await expect(appCard(dev, 'Second app (test)').getByText('The Tech Team declined it')).toBeVisible();
      await expect(appCard(dev, 'Second app (test)').getByText(/Fix the error first\./)).toBeVisible();
    });

    await test.step('The developer deletes it', async () => {
      await appCard(dev, 'Second app (test)').getByRole('button', { name: 'Delete the app' }).click();
      await dev.getByRole('dialog', { name: 'Delete Second app (test)?' }).getByRole('button', { name: 'Delete the app' }).click();
      await expect(dev.getByText('Second app (test) is deleted. Nobody can sign in to it any more.')).toBeVisible();
      await expect(appCard(dev, 'Second app (test)')).toHaveCount(0);
    });

    await test.step('Someone who is not on the Tech Team sees no review', async () => {
      await elena.goto(`${SHELL}/admin/apps`);
      await expect(elena.getByRole('region', { name: /Waiting for review/ })).toHaveCount(0);
      await expect(elena.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    });

    await test.step('Keyboard and tablet width', async () => {
      for (const [page, path, heading] of [
        [dev, '/developers/apps', 'Your apps'],
        [admin, '/admin/apps', 'Apps'],
      ] as const) {
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.goto(`${SHELL}${path}`);
        await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
        await expect(page.getByRole('article').or(page.getByRole('row')).first()).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} fits a tablet`).toBeLessThanOrEqual(0);
        await shot(page, `ss4-tablet${path.replaceAll('/', '-')}`);
      }
      const name = dev.getByRole('region', { name: 'Register an app' }).getByLabel('Name');
      await name.focus();
      await dev.keyboard.press('Tab');
      await expect(dev.getByRole('region', { name: 'Register an app' }).getByLabel('Address of the app')).toBeFocused();
      const outline = await dev.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
      expect(outline, 'the focused field shows it').not.toBe('none');
    });
  } finally {
    second?.close();
  }
});

/** Serves a manifest for the second app on :3104, naming the developer's new client. */
function serveManifest(clientId: string): Promise<Server> {
  const manifest = {
    manifestVersion: '0',
    id: 'second-app-test',
    name: 'Second app (test)',
    tagline: 'A test app for the self-service flow',
    stage: 'Plan',
    workstream: 'Partner apps',
    ownerSquad: 'Example partner',
    icon: 'leaf',
    version: '0.1.0',
    status: 'live',
    launch: { mode: 'link' },
    auth: { oidcClientId: clientId, requiredPermission: 'view-app' },
    entryUrl: `${SECOND}/`,
    healthUrl: `${SECOND}/api/health`,
  };
  const server = createServer((req, res) => {
    const body = req.url === '/.well-known/ds-app.json' ? manifest : req.url === '/api/health' ? { ok: true } : null;
    res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(body ?? {}));
  });
  return new Promise((resolve) => server.listen(3104, () => resolve(server)));
}
