// npm run fidelity: the new app beside the current one. First version, made by P1: P8 finishes it.

import { defineConfig, devices } from '@playwright/test';

const NEW_PORT = process.env.FIDELITY_NEW_PORT || '4173';
const LEGACY_PORT = process.env.FIDELITY_LEGACY_PORT || '4174';

const server = (port: string, site: 'new' | 'legacy') => ({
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
  use: { ...devices['Desktop Chrome'], locale: 'pt-BR', channel: process.env.CANAL },
  webServer: [server(NEW_PORT, 'new'), server(LEGACY_PORT, 'legacy')],
});
