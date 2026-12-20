import { defineConfig, devices } from '@playwright/test';
import { WEB_URL } from './e2e/env.ts';

const workers = Number(process.env.E2E_WORKERS ?? '1');

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: Number.isFinite(workers) && workers > 0 ? workers : 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: WEB_URL,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: 'seed',
      testMatch: /seed\.spec\.ts/,
    },
    {
      name: 'read-only',
      testMatch: /tests\/(storefront|local-information|newsroom|i18n)\/.*\.spec\.ts/,
    },
    {
      name: 'cms-and-workflows',
      dependencies: ['read-only'],
      testMatch: /tests\/(forms|cms-admin|cross-app)\/.*\.spec\.ts/,
    },
  ],
});
