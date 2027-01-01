// npm run fidelity: the new app beside the current one. Needs "npm run build" and "assemble" first.
// FIDELITY_NEW_SITE=legacy puts the current app on both sides, to check the command itself.

import { defineConfig, devices } from '@playwright/test';

const NEW_PORT = process.env.FIDELITY_NEW_PORT || '4173';
const LEGACY_PORT = process.env.FIDELITY_LEGACY_PORT || '4174';
const NEW_SITE = process.env.FIDELITY_NEW_SITE || 'new';

const server = (port: string, site: string) => ({
  command: `npm run serve -- --site ${site} --port ${port}`,
  url: `http://127.0.0.1:${port}/coaxo/`,
  reuseExistingServer: false,
});

export default defineConfig({
  testDir: './e2e/fidelity',
  testMatch: '**/*.fidelity.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  // A whole screen takes many captures on each side.
  timeout: 180_000,
  use: {
    ...devices['Desktop Chrome'],
    locale: 'pt-BR',
    channel: process.env.CANAL,
    // The options of testes/testar_app.mjs: WebGL drawn by program, sound without a click.
    launchOptions: {
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--autoplay-policy=no-user-gesture-required',
        // Redrawing only what changed smooths the edges of curves another way, now and then and
        // on either app, depending on the load: every frame is drawn whole.
        '--disable-partial-raster',
      ],
    },
  },
  webServer: [server(NEW_PORT, NEW_SITE), server(LEGACY_PORT, 'legacy')],
});
