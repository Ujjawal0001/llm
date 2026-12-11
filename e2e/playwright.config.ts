import path from 'node:path';
import { defineConfig } from '@playwright/test';

const rootDir = path.resolve(__dirname, '..');

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:3000',
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm --prefix backend run start',
      cwd: rootDir,
      url: 'http://localhost:5000/api/v1/health',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: 'npm --prefix frontend run start',
      cwd: rootDir,
      url: 'http://localhost:3000/login',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
