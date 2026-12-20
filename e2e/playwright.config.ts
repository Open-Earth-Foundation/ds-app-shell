import { defineConfig } from '@playwright/test';

// Runs against the demo started by ./scripts/dev.sh. Uses the Google Chrome
// installed on the machine (PW_CHANNEL=chromium after `npx playwright install chromium` otherwise).
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: 0,
  // One browser at a time: the tests share the demo's identity sessions.
  workers: 1,
  reporter: [['list']],
  use: {
    channel: process.env.PW_CHANNEL ?? 'chrome',
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
});
