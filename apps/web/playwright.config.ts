import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets two folders run their tests on the same computer at once.
const PORT = process.env.E2E_PORT || '4173';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const SERVICE_WORKER_TESTS = /(offline|root-swap)\.spec\.ts$/;
// Lets context.route answer the requests a service worker makes.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';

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
    // Behind a service worker, page.route misses requests and a test could reach the internet.
    serviceWorkers: 'block',
  },
  // Only the tests about the service worker let it in.
  projects: [
    { name: 'app', testIgnore: SERVICE_WORKER_TESTS },
    { name: 'offline', testMatch: SERVICE_WORKER_TESTS, use: { serviceWorkers: 'allow' } },
  ],
  webServer: {
    command: `npm run serve -- --port ${PORT}`,
    url: `${ORIGIN}/coaxo/`,
    // A server already on the port may be serving the _site/ of another folder.
    reuseExistingServer: false,
  },
});
