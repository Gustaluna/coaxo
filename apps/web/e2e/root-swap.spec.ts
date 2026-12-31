// The swap of the current app for the new one at the same address, and back (test 6 of the
// spec). It runs its own server, to change the folder behind one port while the browser is open.

import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site.ts';

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_DIR = resolve(import.meta.dirname, '../../../_site');

// The legacy app downloads and loads its models, and fills its offline cache.
test.describe.configure({ timeout: 180_000 });

let site: SiteServer;
let address: string;

test.beforeAll(async () => {
  site = await startSiteServer({ siteDir: LEGACY_DIR, port: 0 });
  address = `http://127.0.0.1:${(site.server.address() as AddressInfo).port}/coaxo/`;
});

test.afterAll(async () => {
  site.server.closeAllConnections();
  await new Promise((done) => site.server.close(done));
});

/** The legacy app marks the body once its sound model is loaded. */
async function waitForModel(page: Page): Promise<void> {
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
}

/** Saves one recording and one preference with the current app. */
async function useLegacyApp(page: Page): Promise<void> {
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

/** Everything the person has stored: preferences and every row of the database. */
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
    const stores: Record<string, string> = {};
    for (const name of database.objectStoreNames) {
      const store = database.transaction(name).objectStore(name);
      const [keys, values] = await Promise.all([read(store.getAllKeys()), read(store.getAll())]);
      // JSON turns audio and photos into {}: keep their size.
      stores[name] = JSON.stringify([keys, values], (_key, value) => {
        if (value instanceof Blob) {
          return `Blob of ${value.size} bytes`;
        }
        return value instanceof ArrayBuffer ? `${value.byteLength} bytes` : value;
      });
    }
    database.close();
    return { version: database.version, stores, preferences: { ...localStorage } };
  });
}

test('the new app takes over the address and gives it back with the data intact', async ({
  page,
}) => {
  await page.goto(address);
  await waitForModel(page);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {
    timeout: 60_000,
  });
  await useLegacyApp(page);
  const before = await readStored(page);
  expect(before.preferences['coaxo-sensibilidade']).toBe('"alta"');
  expect(before.stores.fichas).not.toBe('[[],[]]');
  expect(before.stores.sons).toMatch(/Blob of \d+ bytes|\d+ bytes/);

  site.serveFrom(NEW_DIR);
  const response = await page.goto(address);
  // Proof that this is the case under test: the worker of the current app answers for the new one.
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(
    page.getByRole('heading', { name: 'O novo Coaxo está em construção' }),
  ).toBeVisible();
  expect(await readStored(page)).toEqual(before);

  site.serveFrom(LEGACY_DIR);
  await page.goto(address);
  await waitForModel(page);
  await page.locator('nav [data-tela="gravacoes"]').click();
  await expect(page.locator('[data-gravacao]')).toHaveCount(1);
  expect(await readStored(page)).toEqual(before);
});
