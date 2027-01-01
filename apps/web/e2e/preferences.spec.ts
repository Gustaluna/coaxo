// The preferences are shared with the current app: same keys and texts, at the same address. It
// runs its own server, to change the folder behind one port while the browser is open.

import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site.ts';

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_DIR = resolve(import.meta.dirname, '../../../_site');
const MODEL_FILES = /\/modelo\/(ouvido\.onnx|lugar\.onnx|cabeca\.bin)(\?|$)/;

// The offline cache of the current app would answer for the folder that was swapped out.
test.use({ serviceWorkers: 'block' });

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

// Never answered: the preferences do not need the models of the current app.
test.beforeEach(async ({ page }) => {
  await page.route(MODEL_FILES, () => undefined);
});

async function openApp(page: Page, siteDir: string): Promise<void> {
  site.serveFrom(siteDir);
  await page.goto(address);
  // The current app is ready once app.js runs, before "load"; its models never answer. The new
  // one answers taps once React runs. Its network never gets quiet, with lugar.onnx held.
  if (siteDir === NEW_DIR) {
    await page.waitForFunction(() => {
      const main = document.querySelector('main');
      return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
    });
  }
}

const readStored = (page: Page) => page.evaluate(() => ({ ...localStorage }));

const CHOSEN = {
  'coaxo-lugar': expect.stringMatching(/^\{"nome":"Recife, PE","lat":-?[\d.]+,"lon":-?[\d.]+\}$/),
  'coaxo-sensibilidade': '"alta"',
  'coaxo-teste': 'false',
  'coaxo-vermelha': 'true',
};

/** The same taps in both apps, by the marks of the current one. */
async function choose(page: Page): Promise<void> {
  await page.locator('#abrir-lugar').click();
  await page.locator('#busca-cidade').fill('recife');
  await page.locator('#cidades button', { hasText: 'Recife, PE' }).click();
  await page.locator('#abrir-ajustes').click();
  await page.locator('[data-sens="alta"]').click();
  await page.locator('#opcao-teste').uncheck();
  await page.locator('#opcao-vermelha').check();
  await page.keyboard.press('Escape');
}

async function expectChosen(page: Page): Promise<void> {
  await expect(page.locator('#nome-lugar')).toHaveText('Recife, PE');
  await expect(page.locator('html')).toHaveAttribute('data-vermelha', '');
  await page.locator('#abrir-ajustes').click();
  await expect(page.locator('[data-sens="alta"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#opcao-teste')).not.toBeChecked();
  await expect(page.locator('#opcao-vermelha')).toBeChecked();
  await page.keyboard.press('Escape');
}

async function removePlace(page: Page): Promise<void> {
  await page.locator('#abrir-lugar').click();
  await page.locator('[data-sem-lugar]').click();
}

for (const [writer, writerDir, reader, readerDir] of [
  ['current', LEGACY_DIR, 'new', NEW_DIR],
  ['new', NEW_DIR, 'current', LEGACY_DIR],
] as const) {
  test(`what the ${writer} app saves, the ${reader} one shows`, async ({ page }) => {
    await openApp(page, writerDir);
    await choose(page);
    const saved = await readStored(page);
    expect(saved).toEqual(CHOSEN);

    await openApp(page, readerDir);
    await expectChosen(page);
    expect(await readStored(page)).toEqual(saved);

    // Removing the place keeps the key, with "null", which both read as no place.
    await removePlace(page);
    expect((await readStored(page))['coaxo-lugar']).toBe('null');
    await openApp(page, writerDir);
    await expect(page.locator('#nome-lugar')).toHaveText('Escolher lugar');
  });
}

test('"Luz vermelha" lights up at once and stays after a reload', async ({ page }) => {
  await openApp(page, NEW_DIR);
  const root = page.locator('html');
  await page.locator('#abrir-ajustes').click();
  await page.locator('#opcao-vermelha').check();
  await expect(root).toHaveAttribute('data-vermelha', '');
  await page.reload();
  await expect(root).toHaveAttribute('data-vermelha', '');

  await page.locator('#abrir-ajustes').click();
  await page.locator('#opcao-vermelha').uncheck();
  await expect(root).not.toHaveAttribute('data-vermelha');
});

test('with the storage forbidden, a choice holds until the app closes', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await openApp(page, NEW_DIR);
  await page.locator('#abrir-ajustes').click();
  await page.locator('[data-sens="baixa"]').click();
  await page.keyboard.press('Escape');
  await page.locator('#abrir-ajustes').click();
  await expect(page.locator('[data-sens="baixa"]')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
