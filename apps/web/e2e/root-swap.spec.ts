// The swap of the current app for the new one at the same address, and back, with the service
// workers of both ("a troca na raiz" of the spec, and part P3 of E6).

import { mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import {
  ASK,
  cacheContents,
  cloneSite,
  controlled,
  HEAVY_FILE,
  KEPT,
  LEGACY_DIR,
  NEW_DIR,
  RECIFE,
  type SwitchableSite,
  startSwitchableSite,
  takenOver,
} from './switchable-site';

// The legacy app downloads and loads its models, and fills its offline cache.
test.describe.configure({ timeout: 300_000 });

let site: SwitchableSite;
let temporary: string;

test.beforeEach(async ({ context }) => {
  site = await startSwitchableSite(LEGACY_DIR);
  temporary = await mkdtemp(join(tmpdir(), 'root-swap-'));
  await site.fakeInternet(context);
});

test.afterEach(async () => {
  await site.close();
  await rm(temporary, { recursive: true, force: true });
});

const tab = (page: Page, name: string) => page.locator(`nav [data-tela="${name}"]`);
const keep = (page: Page) => page.locator('#guardar-fotos');
const heading = (page: Page) => page.getByRole('heading', { name: 'Quem está cantando?' });

/** The legacy app marks the body once its sound model is loaded. */
async function waitForModel(page: Page): Promise<void> {
  await page.locator('body[data-pronto]').waitFor({ timeout: 90_000 });
}

/** Saves one recording and one preference with the current app, under its service worker. */
async function useLegacyApp(page: Page): Promise<void> {
  await page.goto(site.address);
  await waitForModel(page);
  await controlled(page);
  await page.evaluate((place) => localStorage.setItem('coaxo-lugar', place), RECIFE);
  // Again, so that the models pass through the service worker and are kept.
  await page.reload();
  await waitForModel(page);
  await page.locator('#abrir-ajustes').click();
  await page.locator('[data-sens="alta"]').click();
  await page.keyboard.press('Escape');
  // The example recording stands in for the microphone and is saved like any other.
  await page.locator('#mais').click();
  await page.locator('#ouvir-exemplo').click();
  // Recordings under 2 s are thrown away.
  await expect(page.locator('#relogio')).toHaveText(/^0:(0[3-9]|[1-3]\d)$/, { timeout: 30_000 });
  await page.locator('#botao').click();
  await expect(page.locator('#tela-gravacao h1')).toBeVisible({ timeout: 30_000 });
}

/** Everything the person has stored: preferences and every row of the database, byte by byte. */
function readStored(page: Page) {
  return page.evaluate(async () => {
    // Version 3, as the app does: opening with no version could create an empty database.
    const database = await new Promise<IDBDatabase>((done, fail) => {
      const request = indexedDB.open('coaxo', 3);
      request.onsuccess = () => done(request.result);
      request.onerror = () => fail(request.error);
    });
    const read = <T>(request: IDBRequest<T>) =>
      new Promise<T>((done, fail) => {
        request.onsuccess = () => done(request.result);
        request.onerror = () => fail(request.error);
      });
    const digest = async (bytes: ArrayBuffer) =>
      Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('');
    // JSON turns audio and photos into {}: each one becomes the hash of its bytes.
    const plain = async (value: unknown): Promise<unknown> => {
      if (value instanceof Blob) {
        return `Blob ${value.type} ${await digest(await value.arrayBuffer())}`;
      }
      if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
        const bytes = ArrayBuffer.isView(value) ? new Uint8Array(value.buffer).slice() : value;
        return `bytes ${await digest(bytes as ArrayBuffer)}`;
      }
      if (Array.isArray(value)) {
        return Promise.all(value.map(plain));
      }
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        const entries = Object.entries(value).map(async ([key, one]) => [key, await plain(one)]);
        return Object.fromEntries(await Promise.all(entries));
      }
      return value;
    };
    const stores: Record<string, string> = {};
    for (const name of database.objectStoreNames) {
      const store = database.transaction(name).objectStore(name);
      const rows = await Promise.all([read(store.getAllKeys()), read(store.getAll())]);
      stores[name] = JSON.stringify(await plain(rows));
    }
    database.close();
    return { version: database.version, stores, preferences: { ...localStorage } };
  });
}

/** Opens the new app over the current one and waits for its service worker to take over. */
async function swapToNew(page: Page, folder = NEW_DIR) {
  site.serveFrom(folder);
  const response = await page.goto(site.address);
  await expect.poll(() => takenOver(page), { timeout: 120_000 }).toBe(true);
  return response;
}

async function regionWorks(page: Page): Promise<void> {
  await tab(page, 'perto').click();
  await expect(keep(page)).toHaveText(KEPT);
  await page.locator('#perto .bola >> nth=0').click();
  await page.waitForTimeout(1500);
  await expect(page.locator('#perto .bola.tocando')).toHaveCount(1);
  await page.locator('#perto .bola.tocando').click();
}

test('the new app takes over the address and gives it back with the data intact', async ({
  context,
  page,
}) => {
  await useLegacyApp(page);
  await tab(page, 'perto').click();
  await expect(keep(page)).toHaveText(ASK);
  await keep(page).click();
  await expect(keep(page)).toHaveText(KEPT, { timeout: 120_000 });
  await page.evaluate(async () => (await caches.open('outro-app')).put('x', new Response('kept')));
  // A tab of the current app that stays open through the swap.
  const oldTab = await context.newPage();
  await oldTab.goto(site.address);
  await waitForModel(oldTab);

  const before = await readStored(page);
  expect(before.preferences['coaxo-sensibilidade']).toBe('"alta"');
  expect(before.stores.fichas).not.toBe('[[],[]]');
  expect(before.stores.sons).toMatch(/Blob [^"]* [0-9a-f]{64}|bytes [0-9a-f]{64}/);
  const old = await cacheContents(page);
  const oldName = Object.keys(old).find((name) => /^coaxo-\d/.test(name)) as string;
  const kept = old[oldName]?.filter((address) => HEAVY_FILE.test(address)) as string[];
  for (const pattern of [/ouvido\.onnx/, /olho\.onnx/, /cabeca\.bin/, /\.wasm/, /\.mp3/]) {
    expect(kept.some((address) => pattern.test(address))).toBe(true);
  }

  site.clear();
  const response = await swapToNew(page);
  // Proof that this is the case under test: the worker of the current app answers for the new one.
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(heading(page)).toBeVisible();
  await page.locator('body[data-place-ready]').waitFor({ timeout: 60_000 });

  expect(site.requests().filter((address) => kept.includes(address))).toEqual([]);
  const now = await cacheContents(page);
  expect(Object.keys(now).sort()).toEqual([
    expect.stringMatching(/^coaxo-app-/),
    'coaxo-fotos',
    'coaxo-heavy',
    'outro-app',
  ]);
  expect(now['coaxo-heavy']).toEqual(expect.arrayContaining(kept));
  expect(now['coaxo-fotos']).toEqual(old['coaxo-fotos']);
  expect(now['outro-app']).toEqual(old['outro-app']);
  expect(await readStored(page)).toEqual(before);
  await tab(oldTab, 'perto').click();
  await expect(oldTab.locator('#tela-perto')).toBeVisible();
  await oldTab.close();

  await site.cut(context, true);
  await page.reload();
  await page.locator('body[data-place-ready]').waitFor({ timeout: 60_000 });
  await regionWorks(page);
  await site.cut(context, false);

  site.serveFrom(LEGACY_DIR);
  await page.goto(site.address);
  await waitForModel(page);
  await tab(page, 'gravacoes').click();
  await expect(page.locator('[data-gravacao]')).toHaveCount(1);
  expect(await readStored(page)).toEqual(before);
  await regionWorks(page);
});

test('takes over with no room to keep what is heavy', async ({ page }) => {
  await useLegacyApp(page);
  const before = await readStored(page);
  const full = join(temporary, 'site');
  await cloneSite(NEW_DIR, full);
  // The caches of the worker fail on what is heavy, as a full disk would.
  const worker = await readFile(join(full, 'sw.js'), 'utf8');
  await writeFile(
    join(full, 'sw.js'),
    `const put = Cache.prototype.put;
Cache.prototype.put = function (asked, response) {
  return /\\.(onnx|bin|wasm|pac|mp3)(\\?|$)/.test(asked.url ?? asked)
    ? Promise.reject(new DOMException('no room', 'QuotaExceededError'))
    : put.call(this, asked, response);
};
${worker}`,
  );

  await swapToNew(page, full);

  await expect(heading(page)).toBeVisible();
  expect((await cacheContents(page))['coaxo-heavy']).toEqual([]);
  expect(await readStored(page)).toEqual(before);
});

test('an installation cut halfway leaves the current app working, and the next one ends', async ({
  context,
  page,
}) => {
  await useLegacyApp(page);
  const before = await readStored(page);
  const old = await cacheContents(page);
  const broken = join(temporary, 'site');
  await cloneSite(NEW_DIR, broken);
  await unlink(join(broken, 'dados/tipos.json'));

  site.serveFrom(broken);
  site.clear();
  // The new worker is found from the open page, and fails to install.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await new Promise<void>((done) => {
      registration?.addEventListener('updatefound', () => {
        const next = registration.installing;
        next?.addEventListener('statechange', () => {
          if (next.state === 'redundant') {
            done();
          }
        });
      });
      registration?.update();
    });
  });
  expect(site.requests()).toContain('dados/tipos.json');
  const after = await cacheContents(page);
  for (const [name, addresses] of Object.entries(old)) {
    expect(after[name]).toEqual(expect.arrayContaining(addresses));
  }

  await site.cut(context, true);
  await page.reload();
  await waitForModel(page);
  expect(await readStored(page)).toEqual(before);
  await site.cut(context, false);

  await swapToNew(page);
  await expect(heading(page)).toBeVisible();
  expect(await readStored(page)).toEqual(before);
});

test('an old page from the cache, with the new site up, gives way on reload', async ({ page }) => {
  await useLegacyApp(page);
  const before = await readStored(page);

  site.serveFrom(NEW_DIR);
  site.clear();
  // A slow first answer: after 5 s the current worker gives the page it had kept.
  site.delayOnce('', 8000);
  await page.goto(site.address);
  // The old page, whose program is no longer on the site: it never gets ready.
  await expect(page.locator('script[src="app.js"]')).toHaveCount(1);
  await expect(page.locator('body[data-pronto]')).toHaveCount(0);

  await page.reload();
  await expect.poll(() => takenOver(page), { timeout: 120_000 }).toBe(true);
  await page.reload();
  await expect(heading(page)).toBeVisible();
  await page.locator('body[data-place-ready]').waitFor({ timeout: 60_000 });
  expect(await readStored(page)).toEqual(before);
});
