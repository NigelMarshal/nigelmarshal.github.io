import { defineConfig } from '@playwright/test';

// Looks at the site as it is online. The tests of a change are in tests/.
export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  use: { baseURL: process.env.LOOK_AT || 'https://www.nigelmarshal.com' },
});
