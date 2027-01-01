// "Onde ocorre": the map of the species page.

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';

const APP = '/coaxo/';
const SCREEN = '#tela-especie';
const MAP = `${SCREEN} [data-mapa]`;
const LEGEND = `${SCREEN} [data-legenda] li`;
const SOURCE = `${SCREEN} [data-fontemapa]`;

/** Every request that leaves the app gets a fake answer; returns the addresses asked of GBIF. */
async function fakeInternet(page: Page): Promise<string[]> {
  const gbif: string[] = [];
  await page.route(/^https:/, (route) => {
    if (route.request().url().startsWith('https://api.gbif.org/')) {
      gbif.push(route.request().url());
    }
    return fakeAnswer(route);
  });
  return gbif;
}

/** Through the search of "Por perto", as a person would. */
async function openSpecies(page: Page, sci: string): Promise<void> {
  await page.click('nav [data-tela=perto]');
  await page.fill('#busca', sci);
  await page.click(`#tela-perto [data-sci="${sci}"]`);
  await expect(page.locator(`${SCREEN} [data-mapa][data-sci="${sci}"]`)).toBeVisible();
}

// A screenshot: with GBIF tiles on it, the canvas no longer lets its pixels be read.
// The mouse goes away first, as the button over the map lights up under it.
const pixels = async (page: Page) => {
  await page.mouse.move(0, 0);
  await page.locator(`${SCREEN} [data-mundo]`).blur();
  return (await page.locator(MAP).screenshot()).toString('base64');
};

const painted = (page: Page) =>
  page.locator(MAP).evaluate((canvas) => {
    const { width, height } = canvas as HTMLCanvasElement;
    return width > 300 && height > 150;
  });

test('draws where the species lives, with legend and sources', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const gbif = await fakeInternet(page);
  await page.goto(APP);
  await openSpecies(page, 'Boana faber');

  await expect(page.locator(LEGEND).last()).toHaveText('registros do GBIF');
  await expect(page.locator(LEGEND)).toContainText([
    'países',
    'área provável',
    'levantamentos na Mata Atlântica',
  ]);
  await expect(page.locator(SOURCE)).toHaveText(/^Fonte: .+\. Registros: GBIF\.$/);
  expect(await painted(page)).toBe(true);
  expect(gbif.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('switches between the world and the near view', async ({ page }) => {
  await fakeInternet(page);
  await page.goto(APP);
  await openSpecies(page, 'Boana faber');
  await expect(page.locator(LEGEND).last()).toHaveText('registros do GBIF');
  const button = page.locator(`${SCREEN} [data-mundo]`);
  await expect(button).toHaveText('Ver o mundo');
  // The legend shows with the first tile: the others still have to be pasted.
  await page.waitForTimeout(500);
  const near = await pixels(page);

  await button.click();
  await expect(button).toHaveText('Ver de perto');
  await expect.poll(() => pixels(page)).not.toBe(near);
  await expect(page.locator(LEGEND).filter({ hasText: 'registros do GBIF' })).toHaveCount(1);

  await button.click();
  await expect(button).toHaveText('Ver o mundo');
  await expect.poll(() => pixels(page)).toBe(near);
});

test('asks GBIF nothing, and says nothing of it, without internet', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false });
  });
  const gbif = await fakeInternet(page);
  await page.goto(APP);
  await openSpecies(page, 'Boana faber');

  await expect(page.locator(SOURCE)).toHaveText(/^Fonte: .+\.$/);
  await expect(page.locator(LEGEND).first()).toBeVisible();
  await expect(page.locator(SOURCE)).not.toContainText('GBIF');
  await expect(page.locator(LEGEND).filter({ hasText: 'GBIF' })).toHaveCount(0);
  expect(gbif).toEqual([]);
});

test('leaves GBIF out of the legend when no tile comes', async ({ page }) => {
  await fakeInternet(page);
  await page.route('https://api.gbif.org/**', (route) => route.abort());
  await page.goto(APP);
  await openSpecies(page, 'Boana faber');

  await expect(page.locator(LEGEND).first()).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator(SOURCE)).not.toContainText('Registros');
});

test('draws another species from scratch', async ({ page }) => {
  await fakeInternet(page);
  await page.goto(APP);
  await openSpecies(page, 'Boana faber');
  await expect(page.locator(LEGEND).first()).toBeVisible();
  await page.click(`${SCREEN} [data-mundo]`);
  const faber = await pixels(page);

  await openSpecies(page, 'Rhinella marina');
  await expect(page.locator(`${SCREEN} [data-mundo]`)).toHaveText('Ver o mundo');
  await expect(page.locator(LEGEND).filter({ hasText: 'levada por pessoas' })).toHaveCount(1);
  expect(await pixels(page)).not.toBe(faber);
});
