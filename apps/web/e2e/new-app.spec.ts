// The new app on its own, at /coaxo/ (tests 1 to 5 of the spec).

import { expect, type Page, test } from '@playwright/test';

const NEW_APP = '/coaxo/';

const heading = (page: Page) =>
  page.getByRole('heading', { name: 'O novo Coaxo está em construção' });

/** Opens the new app and waits for its fonts and any late request. */
async function openNewApp(page: Page): Promise<void> {
  await page.goto(NEW_APP, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

for (const [width, height] of [
  [390, 844],
  [1280, 800],
] as const) {
  test(`opens at ${width} px with no sideways scroll and no errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') {
        errors.push(message.text());
      }
    });
    page.on('requestfailed', (request) => errors.push(`failed: ${request.url()}`));
    page.on('response', (response) => {
      if (response.status() >= 400) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.setViewportSize({ width, height });
    await openNewApp(page);

    await expect(heading(page)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('is in Portuguese and open to search engines', async ({ page }) => {
  await openNewApp(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
});

test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false });

  test('the text still appears', async ({ page }) => {
    await page.goto(NEW_APP);
    await expect(heading(page)).toBeVisible();
    await expect(page.getByText('Aqui vai entrar, aos poucos')).toBeVisible();
    await expect(page.getByText('Versão de construção:')).toBeVisible();
  });
});

test('asks nothing from another origin', async ({ page, baseURL }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await openNewApp(page);

  expect(requested.length).toBeGreaterThan(0);
  const origin = new URL(baseURL ?? '').origin;
  expect(requested.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});

test('on a clean device, leaves nothing stored', async ({ page, context }) => {
  await openNewApp(page);
  // A late registration or write would show up in this window; the length was chosen.
  await page.waitForTimeout(1000);

  const stored = await page.evaluate(async () => ({
    databases: (await indexedDB.databases()).map((database) => database.name),
    localStorage: Object.keys(localStorage),
    sessionStorage: Object.keys(sessionStorage),
    caches: await caches.keys(),
    serviceWorkers: (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope),
  }));
  expect(stored).toEqual({
    databases: [],
    localStorage: [],
    sessionStorage: [],
    caches: [],
    serviceWorkers: [],
  });
  expect(await context.cookies()).toEqual([]);
});

test('an address that does not exist shows the 404 of Coaxo', async ({ page }) => {
  const response = await page.goto(`${NEW_APP}nao-existe/`);

  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle('Página não encontrada · Coaxo');
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
  // Reachable and usable with the keyboard alone.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Ir para o começo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(NEW_APP);
  await expect(heading(page)).toBeVisible();
});
