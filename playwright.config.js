import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4190',
    launchOptions: { executablePath: process.env.CHROME_BIN },
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4190',
    url: 'http://127.0.0.1:4190',
    reuseExistingServer: true,
  },
});
