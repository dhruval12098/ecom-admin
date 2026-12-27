import path from 'node:path';
import { defineConfig } from '@playwright/test';

// Started by "npm run test:browser" (tests/browser/run.mjs), which also sets these ports.
const { API_PORT = '', APP_PORT = '', BACKEND_DIR = '../Backend', CI } = process.env;
const app = `http://localhost:${APP_PORT}`;

export default defineConfig({
  testDir: './tests/browser',
  // All tests share one practice shop, which every file fills again.
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  retries: CI ? 1 : 0,
  forbidOnly: Boolean(CI),
  reporter: [['list'], ...(CI ? [['github'] as const] : []), ['html', { open: 'never', outputFolder: 'test-report' }]],
  outputDir: './test-results',
  use: {
    baseURL: app,
    actionTimeout: 8_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // The Chrome that is already on this computer; the pipeline installs its own.
    channel: CI ? undefined : 'chrome',
    timezoneId: 'Europe/Brussels',
    locale: 'en-GB'
  },
  projects: [{ name: 'computer', use: { viewport: { width: 1366, height: 850 } } }],
  webServer: [
    {
      command: `node "${path.resolve(BACKEND_DIR, 'tests/browser/server.js')}" ${API_PORT}`,
      cwd: BACKEND_DIR,
      port: Number(API_PORT) + 1,
      timeout: 60_000
    },
    { command: `node node_modules/next/dist/bin/next start -p ${APP_PORT}`, url: app, timeout: 60_000 }
  ]
});
