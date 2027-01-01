// "Por país" in Por perto (part P3 of E5). It runs its own server, to put the current app and the
// new one behind the same port and see that each opens with the country chosen in the other.

import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site.ts';
import { fakeAnswer } from './fake-internet';

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_DIR = resolve(import.meta.dirname, '../../../_site');

// The same origin serves both apps: a service worker would answer for the other one.
test.use({ serviceWorkers: 'block' });
test.describe.configure({ timeout: 90_000 });

const LISBON = { nome: 'Lisboa', lat: 38.72, lon: -9.14 };
const ICELAND = { nome: 'Reykjavik', lat: 64.15, lon: -21.94 };
const SENTENCE = /registrados?\. O app reconhece [\d.]+ pelo canto e [\d.]+ pela foto\./;

const screen = (page: Page) => page.locator('#tela-perto');
const count = (page: Page) => page.locator('#conta');
const picker = (page: Page) => page.locator('#pais');
const rows = (page: Page) => page.locator('#especies .linha');
const filter = (page: Page, name: string) => page.locator(`[data-filtro="${name}"]`);
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('coaxo-pais'));

let site: SiteServer;
let address: string;

test.beforeAll(async () => {
  site = await startSiteServer({ siteDir: NEW_DIR, port: 0 });
  address = `http://127.0.0.1:${(site.server.address() as AddressInfo).port}/coaxo/`;
});

test.afterAll(async () => {
  site.server.closeAllConnections();
  await new Promise((done) => site.server.close(done));
});

let errors: string[];

test.beforeEach(async ({ page }) => {
  site.serveFrom(NEW_DIR);
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

/** Opens the app with what is already chosen on the device, and goes to "Por país". */
async function openByCountry(page: Page, place?: typeof LISBON, country?: string): Promise<void> {
  await page.goto(address);
  await page.evaluate(
    ([place, country]) => {
      localStorage.clear();
      if (place) {
        localStorage.setItem('coaxo-lugar', place);
      }
      if (country) {
        localStorage.setItem('coaxo-pais', country);
      }
    },
    [place && JSON.stringify(place), country && JSON.stringify(country)] as const,
  );
  await showByCountry(page);
}

async function showByCountry(page: Page): Promise<void> {
  await page.goto(address, { waitUntil: 'load' });
  // The current app fills its tabs only after its scripts run: the click is tried until it works.
  await expect(async () => {
    await tab(page, 'Por perto').click();
    await filter(page, 'pais').click({ timeout: 1000 });
    await expect(count(page)).toHaveText(SENTENCE, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
}

test('starts with the country saved, of the place or Brazil, and opening saves nothing', async ({
  page,
}) => {
  await openByCountry(page);
  await expect(picker(page)).toHaveValue('BR');
  await expect(count(page)).toContainText('anuros registrados.');
  expect(await saved(page)).toBeNull();

  await openByCountry(page, LISBON);
  await expect(picker(page)).toHaveValue('PT');
  expect(await saved(page)).toBeNull();

  await openByCountry(page, ICELAND);
  await expect(picker(page)).toHaveValue('BR');

  await openByCountry(page, LISBON, 'CO');
  await expect(picker(page)).toHaveValue('CO');
});

test('a choice is saved, survives reloading and remakes the list', async ({ page }) => {
  await openByCountry(page);
  await picker(page).selectOption('MC');
  await expect(count(page)).toHaveText(/^1 anuro registrado\./);
  await expect(rows(page)).toHaveCount(1);
  expect(await saved(page)).toBe('"MC"');

  await showByCountry(page);
  await expect(picker(page)).toHaveValue('MC');
  await expect(rows(page)).toHaveCount(1);
});

test('the country is decided once: a new place changes it only after reloading', async ({
  page,
}) => {
  await openByCountry(page, LISBON);
  await page.locator('#abrir-lugar').click();
  await page.locator('#busca-cidade').fill('Bogot');
  await page.locator('#cidades button', { hasText: 'Bogot' }).first().click();
  await tab(page, 'Descobrir').click();
  await tab(page, 'Por perto').click();
  await expect(picker(page)).toHaveValue('PT');

  await showByCountry(page);
  await expect(picker(page)).toHaveValue('CO');
});

test('searching hides the countries, and clearing brings them back', async ({ page }) => {
  await openByCountry(page);
  const sentence = await count(page).textContent();
  await page.locator('#busca').fill('cururu');
  await expect(count(page)).toHaveText(/encontrada/);
  await expect(page.locator('#por-pais')).toBeHidden();

  await page.locator('#busca').fill('');
  await expect(page.locator('#por-pais')).toBeVisible();
  await expect(count(page)).toHaveText(sentence as string);
});

test('the list of a country grows on scroll', async ({ page }) => {
  await openByCountry(page);
  await expect(rows(page)).toHaveCount(60);
  await screen(page).evaluate((element) => {
    element.scrollTop = 2500;
  });
  await expect.poll(() => rows(page).count()).toBeGreaterThanOrEqual(120);
});

// The stretch "por país" of testes/testar_app.mjs.
test('passes the stretch of testar_app.mjs', async ({ page }) => {
  await openByCountry(page);
  await expect(count(page)).toHaveText(/reconhece [\d.]+ pelo canto e [\d.]+ pela foto/);
  await page.selectOption('#pais', 'PT');
  await expect(count(page)).toHaveText(/^\d\d? anuros/);
});

test('the current app and the new one open with the country chosen in the other', async ({
  page,
}) => {
  site.serveFrom(LEGACY_DIR);
  await openByCountry(page);
  await picker(page).selectOption('PT');
  await expect.poll(() => saved(page)).toBe('"PT"');

  site.serveFrom(NEW_DIR);
  await showByCountry(page);
  await expect(page.getByRole('navigation', { name: 'Partes do app' })).toBeVisible();
  await expect(picker(page)).toHaveValue('PT');
  await picker(page).selectOption('CO');
  expect(await saved(page)).toBe('"CO"');

  site.serveFrom(LEGACY_DIR);
  await showByCountry(page);
  await expect(picker(page)).toHaveValue('CO');
});

// In the current app the focus ring of the page wins over the "outline: 0" of the <select>.
test('the countries show the focus ring of the current app with the keyboard', async ({ page }) => {
  const ring = () =>
    picker(page).evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.borderRadius];
    });
  const focusByKeyboard = async () => {
    await picker(page).focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(picker(page)).toBeFocused();
  };

  site.serveFrom(LEGACY_DIR);
  await openByCountry(page);
  await focusByKeyboard();
  const current = await ring();
  expect(current[0]).toBe('solid');

  site.serveFrom(NEW_DIR);
  await showByCountry(page);
  await focusByKeyboard();
  expect(await ring()).toEqual(current);
});
