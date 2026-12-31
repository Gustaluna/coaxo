import { defineConfig, devices } from '@playwright/test';

const ORIGIN = 'http://127.0.0.1:4173';

// The tests run over the assembled _site/: run "npm run build" and "npm run assemble" first.
export default defineConfig({
  testDir: './e2e',
  // The legacy app loads heavy models: one test at a time keeps the timings stable.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: ORIGIN,
    locale: 'pt-BR',
    // Same escape hatch as testes/testar_app.mjs, to run on an installed browser.
    channel: process.env.CANAL,
    // Lets the legacy app play its example recording without a click on the audio.
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run serve',
    url: `${ORIGIN}/coaxo/`,
    // A server already on the port may be serving the _site/ of another folder.
    reuseExistingServer: false,
  },
});
