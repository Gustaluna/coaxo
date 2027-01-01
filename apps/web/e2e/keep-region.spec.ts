// "Guardar tudo daqui para usar sem internet" (part P2 of E6). It runs its own server, to put the
// current app and the new one behind the same port: each reads what the other kept.

import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site.ts';
import { fakeAnswer } from './fake-internet';

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_DIR = resolve(import.meta.dirname, '../../../_site');

const ASK = 'Guardar tudo daqui para usar sem internet';
const KEPT = 'Guardado para usar sem internet';

// The real model of the photos and every song of the region are downloaded, and the current app
// loads its three models.
test.describe.configure({ timeout: 180_000 });
// The service workers are of part P1 and of the current app: here only the caches written by the
// pages matter.
test.use({ serviceWorkers: 'block' });

let site: SiteServer;
let address: string;
/** The paths asked of the server and the addresses asked outside. */
let requests: string[];
let errors: string[];

test.beforeAll(async () => {
  site = await startSiteServer({ siteDir: NEW_DIR, port: 0 });
  address = `http://127.0.0.1:${(site.server.address() as AddressInfo).port}/coaxo/`;
});

test.afterAll(async () => {
  site.server.closeAllConnections();
  await new Promise((done) => site.server.close(done));
});

test.beforeEach(async ({ page }) => {
  requests = [];
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('request', (request) => requests.push(decodeURIComponent(request.url())));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  await page.addInitScript(() => {
    localStorage.setItem(
      'coaxo-lugar',
      JSON.stringify({ nome: 'Recife, PE', lat: -8.05, lon: -34.9 }),
    );
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const keep = (page: Page) => page.locator('#guardar-fotos');
const tab = (page: Page, name: string) => page.locator(`nav [data-tela="${name}"]`);

/** Opens one of the two apps on "Por perto", with the list made. */
async function openNearby(page: Page, folder: string): Promise<void> {
  site.serveFrom(folder);
  await page.goto(address);
  const ready = folder === NEW_DIR ? 'body[data-place-ready]' : 'body[data-pronto]';
  await page.locator(ready).waitFor({ timeout: 90_000 });
  await tab(page, 'perto').click();
  await expect(keep(page)).toBeVisible();
}

async function keepAll(page: Page): Promise<void> {
  await expect(keep(page)).toHaveText(ASK);
  await keep(page).click();
  await expect(keep(page)).toHaveText(KEPT, { timeout: 90_000 });
  await expect(keep(page)).toBeEnabled();
}

/** The iNaturalist numbers whose list of photos is in the cache. */
const keptNumbers = (page: Page) =>
  page.evaluate(async () => {
    const cache = await caches.open('coaxo-fotos');
    return (await cache.keys()).flatMap((request) => {
      const number = /\/coaxo\/fotos-guardadas\/(\d+)$/.exec(request.url)?.[1];
      return number ? [Number(number)] : [];
    });
  });

/** Opens a species of the list that was kept: its credit comes from the device. */
async function opensFromDevice(page: Page): Promise<void> {
  const numbers = new Set(await keptNumbers(page));
  expect(numbers.size).toBeGreaterThan(20);
  const { especies } = JSON.parse(
    readFileSync(resolve(LEGACY_DIR, 'modelo/especies.json'), 'utf8'),
  ) as { especies: { sci: string; inat?: number }[] };
  const listed = await page
    .locator('#perto .foto-bicho')
    .evaluateAll((all) => all.map((one) => one.getAttribute('data-sci')));
  const found = especies.find((one) => numbers.has(one.inat ?? 0) && listed.includes(one.sci));
  expect(found).toBeDefined();
  requests = [];
  await page.locator(`#perto .foto-bicho[data-sci="${found?.sci}"]`).click();
  await expect(page.locator('#tela-especie')).toContainText(`Pessoa ${found?.inat}`);
  expect(requests.filter((url) => url.includes(`/v2/taxa/${found?.inat}`))).toEqual([]);
}

for (const [first, firstFolder, second, secondFolder] of [
  ['new', NEW_DIR, 'current', LEGACY_DIR],
  ['current', LEGACY_DIR, 'new', NEW_DIR],
] as const) {
  test(`what the ${first} app keeps, the ${second} one uses`, async ({ page }) => {
    await openNearby(page, firstFolder);
    await keepAll(page);

    await openNearby(page, secondFolder);
    await expect(keep(page)).toHaveText(KEPT);
    await opensFromDevice(page);
  });
}

test('says so when the model of the photos does not arrive, and takes another tap', async ({
  page,
}) => {
  await page.route('**/modelo/olho.onnx*', (route) => route.abort());
  await openNearby(page, NEW_DIR);
  await keep(page).click();
  await expect(keep(page)).toHaveText('Não consegui guardar agora');
  await expect(keep(page)).toBeEnabled();

  await page.unroute('**/modelo/olho.onnx*');
  await keep(page).click();
  await expect(keep(page)).toHaveText(KEPT, { timeout: 90_000 });
});

test('keeps the whole region and goes on after the screen is left', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route('**/cantos/*.mp3', async (route) => {
    await held;
    await route.continue();
  });
  await openNearby(page, NEW_DIR);
  await page.locator('[data-grupo="Sapo"]').click();
  await keep(page).click();
  await expect(keep(page)).toBeDisabled();
  await expect(keep(page)).toHaveText(ASK);

  // A list made again starts over, as in the current app.
  await page.locator('[data-grupo="todos"]').click();
  await expect(keep(page)).toBeEnabled();
  await tab(page, 'ouvir').click();
  release();

  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('coaxo-fotos')))
    .toBe('"Recife, PE"');
  await tab(page, 'perto').click();
  await expect(keep(page)).toHaveText(KEPT);
  // Of every group, although "Sapos" was chosen at the tap.
  const songs = requests.filter((url) => url.endsWith('.mp3'));
  expect(songs.length).toBeGreaterThan(40);
});
