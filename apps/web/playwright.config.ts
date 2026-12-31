import { defineConfig } from '@playwright/test';

// P6 (browser tests): add the web server (`npm run serve`), baseURL and projects.
export default defineConfig({
  testDir: './e2e',
});
