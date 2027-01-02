// The new app without internet, and its own updates, with the service worker on.

import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { buildWorker } from '../scripts/assemble-site.ts';
import { fillStorage } from './stored-data';
import {
  ASK,
  COUNT,
  cacheContents,
  cacheNames,
  cloneSite,
  controlled,
  HEAVY_FILE,
  KEPT,
  NEW_DIR,
  RECIFE,
  type SwitchableSite,
  startSwitchableSite,
  WEB_DIR,
} from './switchable-site';

// The microphone of Chrome that plays a beep, for the test that records with the real AudioWorklet.
test.use({
  launchOptions: {
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  },
});

// The models and every song of a region are downloaded.
test.describe.configure({ timeout: 180_000 });

let site: SwitchableSite;
let errors: string[];
let outside: string[];
let temporary: string;

test.beforeEach(async ({ context, page }) => {
  site = await startSwitchableSite(NEW_DIR);
  temporary = await mkdtemp(join(tmpdir(), 'offline-'));
  errors = [];
  outside = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  context.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1')) {
      outside.push(request.url());
    }
  });
  await site.fakeInternet(context);
});

test.afterEach(async () => {
  expect(errors).toEqual([]);
  await site.close();
  await rm(temporary, { recursive: true, force: true });
});

const tab = (page: Page, name: string) => page.locator(`nav [data-tela="${name}"]`);
const keep = (page: Page) => page.locator('#guardar-fotos');

/** Opens the app with Recife chosen and waits for the service worker to take it. */
async function visit(page: Page): Promise<void> {
  await page.goto(site.address);
  await controlled(page);
  await page.evaluate((place) => localStorage.setItem('coaxo-lugar', place), RECIFE);
}

/** Loads the page again and opens "Por perto", which needs the model of the place. */
async function reopen(page: Page): Promise<void> {
  await page.reload();
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
  await tab(page, 'perto').click();
  await expect(page.locator('#conta')).toHaveText(COUNT);
}

async function keepRegion(page: Page): Promise<void> {
  await expect(keep(page)).toHaveText(ASK);
  await keep(page).click();
  await expect(keep(page)).toHaveText(KEPT, { timeout: 120_000 });
}

test('a clean device gets only the two caches, and asks nothing outside', async ({ page }) => {
  await page.goto(site.address);
  await controlled(page);

  expect(await cacheNames(page)).toEqual([expect.stringMatching(/^coaxo-app-/), 'coaxo-heavy']);
  const scopes = await page.evaluate(async () =>
    (await navigator.serviceWorker.getRegistrations()).map((one) => new URL(one.scope).pathname),
  );
  expect(scopes).toEqual(['/coaxo/']);
  expect(outside).toEqual([]);
});

test('opens twice and uses the model, with and then without internet', async ({
  context,
  page,
}) => {
  await visit(page);
  // The second visit is the first one whose model worker comes through the service worker.
  await reopen(page);
  await reopen(page);

  await site.cut(context, true);
  await reopen(page);

  await page.locator('#perto .foto-bicho >> nth=0').click();
  await expect(page.locator('#tela-especie .bloco >> nth=0')).toBeVisible();
  await page.locator('#tela-especie [data-voltar]').click();
  await page.locator('[data-filtro="todas"]').click();
  await expect(page.locator('#especies .linha >> nth=20')).toBeVisible();
  await tab(page, 'ouvir').click();
  await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();
  await expect(page.locator('#tela-grupos [data-palco="trio"].pronto')).toBeVisible({
    timeout: 60_000,
  });
});

test('shows the photos and plays the songs of a kept region without internet', async ({
  context,
  page,
}) => {
  await visit(page);
  await reopen(page);
  await keepRegion(page);

  await site.cut(context, true);
  await reopen(page);
  await expect(keep(page)).toHaveText(KEPT);

  await expect
    .poll(() =>
      page
        .locator('#perto .foto-bicho img')
        .evaluateAll((all) => all.filter((one) => (one as HTMLImageElement).naturalWidth).length),
    )
    .toBeGreaterThan(2);
  await page.locator('#perto .bola >> nth=0').click();
  await expect(page.locator('#perto .bola.tocando')).toHaveCount(1);
  // A song that cannot be had loses the mark and shows a message.
  await page.waitForTimeout(1500);
  await expect(page.locator('#perto .bola.tocando')).toHaveCount(1);
  await expect(page.locator('#recado.mostra')).toHaveCount(0);
});

// Where E6 and E7 meet: the screens of what is stored, and the region kept from a filtered list.
test('keeps the whole region under "Faltam no álbum", and the album opens without internet', async ({
  context,
  page,
}) => {
  await page.goto(`${site.address}nao-existe/`);
  await fillStorage(page);
  await visit(page);
  await reopen(page);
  await reopen(page);

  const album = page.locator('#perto .bicho [data-sci="Boana faber"]');
  const marks = page.locator('#perto .bicho .tem');
  await expect(album.first()).toBeVisible();
  const marked = await marks.count();
  expect(marked).toBeGreaterThan(0);
  await page.locator('#perto [data-grupo="faltam"]').click();
  await expect(album).toHaveCount(0);
  await expect(marks).toHaveCount(0);
  await keepRegion(page);
  await expect(marks).toHaveCount(0);
  await page.locator('#perto [data-grupo="todos"]').click();
  await expect(marks).toHaveCount(marked);

  // The song of a species the filter had hidden was kept too.
  const kept = (await cacheContents(page))['coaxo-heavy'] ?? [];
  expect(kept.filter((address) => address.startsWith('cantos/Boana_faber'))).not.toEqual([]);

  await site.cut(context, true);
  await reopen(page);
  await expect(marks).toHaveCount(marked);
  await tab(page, 'album').click();
  await page.locator('#tela-album [data-fig="Boana faber"] >> nth=0').click();
  await expect(page.locator('#tela-figurinha [data-anotar]')).toBeVisible();
  await tab(page, 'gravacoes').click();
  await page.locator('#tela-gravacoes [data-gravacao="1"]').click();
  await expect(page.locator('#tela-gravacao [data-baixar]')).toBeVisible();
});

test('a new version keeps what is heavy, changes a changed song and reloads no tab', async ({
  page,
}) => {
  await visit(page);
  await reopen(page);
  await keepRegion(page);
  const before = await cacheContents(page);
  const oldName = Object.keys(before).find((name) => name.startsWith('coaxo-app-'));
  const song = before['coaxo-heavy']?.find((address) => address.startsWith('cantos/')) as string;

  const next = join(temporary, 'site');
  await cloneSite(NEW_DIR, next);
  await appendFile(join(next, song), 'x');
  await writeFile(join(next, 'sw.js'), await buildWorker(next, WEB_DIR));
  await page.evaluate(() => Object.assign(window, { stillTheSamePage: true }));

  site.serveFrom(next);
  site.clear();
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  await expect
    .poll(
      async () => {
        const names = await cacheNames(page);
        return names.length === 3 && !names.includes(oldName as string);
      },
      { timeout: 60_000 },
    )
    .toBe(true);

  expect(await cacheNames(page)).toEqual([
    expect.stringMatching(/^coaxo-app-/),
    'coaxo-fotos',
    'coaxo-heavy',
  ]);
  expect(site.requests().filter((address) => HEAVY_FILE.test(address))).toEqual([]);

  const length = await page.evaluate(
    async (address) => (await (await fetch(address)).arrayBuffer()).byteLength,
    song,
  );
  expect(length).toBe((await readFile(join(next, song))).length);
  expect(site.requests()).toContain(song);
  expect(await page.evaluate(() => 'stillTheSamePage' in window)).toBe(true);
});

/** Records a few seconds with the microphone and waits for the record on the screen. */
async function record(page: Page): Promise<void> {
  await tab(page, 'ouvir').click();
  await page.locator('#botao').click();
  await expect(page.locator('#relogio')).toHaveText('0:05', { timeout: 30_000 });
  await page.locator('#botao').click();
  await expect(page.locator('#tela-gravacao [data-baixar]')).toBeVisible();
}

test('records with the real microphone program, with and then without internet', async ({
  context,
  page,
}) => {
  await visit(page);
  await reopen(page);
  await record(page);
  await reopen(page);

  await site.cut(context, true);
  await reopen(page);
  await record(page);
  await tab(page, 'gravacoes').click();
  await expect(page.locator('#tela-gravacoes [data-gravacao]')).toHaveCount(2);
  expect(outside).toEqual([]);
});
