// The new app on its own, at /coaxo/ (tests 1 to 5 of the spec).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const NEW_APP = '/coaxo/';

const heading = (page: Page) => page.getByRole('heading', { name: 'Quem está cantando?' });

const LEGACY_PAGE = resolve(import.meta.dirname, '../../legacy/index.html');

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
    await expect(page.getByText('Preparando o ouvido do app…')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Partes do app' })).toBeVisible();
  });
});

/**
 * The head tags that say something about the app (not scripts or stylesheets), with every address
 * resolved against /coaxo/.
 */
function headTags(page: Page, html: string) {
  return page.evaluate((source) => {
    const head = new DOMParser().parseFromString(source, 'text/html').head;
    const base = new URL('/coaxo/', location.origin);
    const tags = head.querySelectorAll(
      'title, meta, link:not([rel="stylesheet"], [rel="preload"])',
    );
    return [...tags].map((tag) => {
      const attributes = [...tag.attributes].map(({ name, value }) => {
        const text = name === 'href' ? new URL(value, base).pathname : value;
        return `${name.toLowerCase()}=${text}`;
      });
      return `${tag.localName} ${attributes.sort().join(' ')} ${tag.textContent}`.trim();
    });
  }, html);
}

test('has every head tag of index.html, with the same content', async ({ page }) => {
  const response = await page.goto(NEW_APP);
  const exported = await headTags(page, (await response?.text()) ?? '');
  const current = await headTags(page, readFileSync(LEGACY_PAGE, 'utf8'));

  expect(current.length).toBeGreaterThan(8);
  for (const tag of current) {
    expect(
      exported.filter((other) => other === tag),
      tag,
    ).toHaveLength(1);
  }
  // No second tag with the same job and another content.
  for (const name of ['name=viewport', 'name=theme-color', 'name=description', 'rel=icon']) {
    expect(
      exported.filter((tag) => tag.includes(name)),
      name,
    ).toHaveLength(1);
  }
  await expect(page.locator('body')).toHaveAttribute('data-tela', 'ouvir');
});

test('"Voltar" and "forward" change screens without loading the page again', async ({ page }) => {
  await openNewApp(page);
  await page.evaluate(() => Object.assign(window, { stillHere: true }));
  const stillHere = () => page.evaluate(() => 'stillHere' in window);
  const groups = page.getByRole('heading', { name: 'Sapo, rã ou perereca?' });

  await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();
  await expect(groups).toBeVisible();
  await page.waitForLoadState('networkidle');
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));

  await page.getByRole('button', { name: '‹ Voltar' }).click();
  await expect(heading(page)).toBeVisible();
  await page.goForward();
  await expect(groups).toBeVisible();
  await page.goBack();
  await expect(heading(page)).toBeVisible();
  // A reload would arrive a moment after the screen changes; the length was chosen.
  await page.waitForTimeout(500);
  expect(await stillHere()).toBe(true);
  expect(requested).toEqual([]);
  await expect(page).toHaveURL(NEW_APP);
});

test('asks nothing from another origin', async ({ page, baseURL }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await openNewApp(page);

  expect(requested.length).toBeGreaterThan(0);
  const origin = new URL(baseURL ?? '').origin;
  expect(requested.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});

test('on a clean device, stores only the empty database of the current app', async ({
  page,
  context,
}) => {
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
    // Born when the app opens, as in the current app.
    databases: ['coaxo'],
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
