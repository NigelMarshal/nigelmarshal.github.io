import { defineConfig } from '@playwright/test';

const port = 4322;

export default defineConfig({
  testDir: 'tests',
  webServer: { command: `npm run preview -- --port ${port} --ignore-lock`, port },
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: 'card.spec.js' },
    { name: 'firefox', use: { browserName: 'firefox' }, testMatch: 'card.spec.js' },
  ],
});
