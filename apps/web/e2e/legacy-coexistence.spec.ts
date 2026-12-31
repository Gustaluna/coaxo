// The new app and the current one in the same browser (tests 6 to 8 of the spec).

import { expect, type Page, test } from '@playwright/test';

const NEW_APP = '/coaxo/novo/';
const LEGACY_APP = '/coaxo/';
const HEADING = 'O novo Coaxo está em construção';

// Every test here downloads and loads the legacy models, and fills its offline cache.
test.describe.configure({ timeout: 120_000 });

/** The legacy app marks the body once its sound model is loaded. */
async function waitForModel(page: Page): Promise<void> {
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
}

/** Opens the current app and waits until its service worker controls the page. */
async function openLegacyWithServiceWorker(page: Page): Promise<void> {
  await page.goto(LEGACY_APP);
  await waitForModel(page);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {
    timeout: 60_000,
  });
}

test('with the current app first, both open and it still loads the model', async ({ page }) => {
  await openLegacyWithServiceWorker(page);

  const response = await page.goto(NEW_APP);
  // Proof that this is the case under test: the legacy worker answers for the new app.
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(page.getByRole('heading', { name: HEADING })).toBeVisible();

  await page.goto(LEGACY_APP);
  await waitForModel(page);
});

test('with the new app first, the current one saves and lists a recording', async ({ page }) => {
  await page.goto(NEW_APP);
  await expect(page.getByRole('heading', { name: HEADING })).toBeVisible();

  await page.goto(LEGACY_APP);
  await waitForModel(page);
  // The example recording stands in for the microphone and is saved like any other.
  await page.locator('#mais').click();
  await page.locator('#ouvir-exemplo').click();
  // Recordings under 2 s are thrown away.
  await expect(page.locator('#relogio')).toHaveText(/^0:(0[3-9]|[1-3]\d)$/, { timeout: 30_000 });
  await page.locator('#botao').click();
  await expect(page.locator('#tela-gravacao h1')).toBeVisible({ timeout: 30_000 });

  await page.locator('nav [data-tela="gravacoes"]').click();
  await expect(page.locator('[data-gravacao]')).toHaveCount(1);
  // Still there after a reload: it was written to the database, not only kept in memory.
  await page.reload();
  await waitForModel(page);
  await page.locator('nav [data-tela="gravacoes"]').click();
  await expect(page.locator('[data-gravacao]')).toHaveCount(1);
});

test('/coaxo/novo with no slash, under the legacy service worker', async ({ page }) => {
  await openLegacyWithServiceWorker(page);
  // Marked only now, so that a broken setup is not counted as the expected failure.
  // The legacy worker follows the redirect and the browser refuses the answer.
  // E1b fixes its sw.js and removes this line.
  test.fail();

  await page.goto('/coaxo/novo');
  await expect(page.getByRole('heading', { name: HEADING })).toBeVisible();
});
