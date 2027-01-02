// E8 in the browser: the new app and the current one hear the same sound on the same address, and
// store the same record. And what can go wrong while listening.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { feed, installMicrophone } from './fake-microphone';
import { fillStorage, RECIFE } from './stored-data';
import { LEGACY_DIR, NEW_DIR, type SwitchableSite, startSwitchableSite } from './switchable-site';

// The models are downloaded and run many times.
test.describe.configure({ timeout: 240_000 });

let site: SwitchableSite;
let errors: string[];
let outside: string[];
let contexts: BrowserContext[];

test.beforeEach(async () => {
  site = await startSwitchableSite(NEW_DIR);
  errors = [];
  outside = [];
  contexts = [];
});

test.afterEach(async () => {
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
  await Promise.all(contexts.map((context) => context.close()));
  await site.close();
});

/** real: the microphone and the AudioWorklet of the browser are left as they are. */
type Setup = { place?: boolean; rate?: number; permission?: string; real?: boolean };

/** A clean device with the fake microphone, watching what leaves it and what it writes down. */
async function device(
  browser: Browser,
  { place, rate, permission, real }: Setup = {},
): Promise<Page> {
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'pt-BR' });
  contexts.push(context);
  if (!real) {
    await installMicrophone(context, { rate, permission });
  }
  if (place) {
    await context.addInitScript((lugar) => {
      localStorage.setItem('coaxo-lugar', lugar);
    }, JSON.stringify(RECIFE));
  }
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  context.on('request', (request) => {
    // No sound and no place go anywhere: only files of the site are asked.
    if (!request.url().startsWith('http://127.0.0.1') || request.method() !== 'GET') {
      outside.push(`${request.method()} ${request.url()}`);
    }
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().length > 400) {
      errors.push(message.text().slice(0, 400));
    }
  });
  return page;
}

const button = (page: Page) => page.locator('#botao');
const toast = (page: Page) => page.locator('#recado');
const tab = (page: Page, name: string) => page.locator(`nav [data-tela="${name}"]`);
const record = (page: Page) => page.locator('#tela-gravacao [data-baixar]');

async function openApp(page: Page, dir = NEW_DIR): Promise<void> {
  site.serveFrom(dir);
  await page.goto(site.address);
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
  await expect(button(page)).toBeEnabled();
}

async function listenFor(page: Page, seconds: number): Promise<void> {
  await button(page).click();
  await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
  await feed(page, seconds);
}

/** The records (without id and time), their sounds byte by byte and the encounters. */
function stored(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((done, fail) => {
      const request = indexedDB.open('coaxo');
      request.onsuccess = () => done(request.result);
      request.onerror = () => fail(request.error);
    });
    const all = <T>(name: string) =>
      new Promise<T[]>((done, fail) => {
        const request = database.transaction(name).objectStore(name).getAll();
        request.onsuccess = () => done(request.result as T[]);
        request.onerror = () => fail(request.error);
      });
    type Row = Record<string, unknown>;
    const records = (await all<Row>('fichas')).map(({ id, quando, ...rest }) => ({
      ...rest,
      // A key holding undefined and a missing one are not the same in the database.
      keys: Object.keys(rest),
    }));
    const sounds = await Promise.all(
      (await all<Blob>('sons')).map(async (one) => ({
        type: one.type,
        size: one.size,
        hash: [
          ...new Uint8Array(await crypto.subtle.digest('SHA-256', await one.arrayBuffer())),
        ].join('.'),
      })),
    );
    const encounters = (await all<Row>('encontros')).map(({ id, quando, gravacao, ...rest }) => ({
      ...rest,
    }));
    database.close();
    return { records, sounds, encounters };
  });
}

for (const [name, setup] of [
  ['with a place', { place: true }],
  ['without a place', {}],
  ['on a device fixed at 48 kHz', { place: true, rate: 48000 }],
  ['on a device fixed at 44.1 kHz', { rate: 44100 }],
] as const) {
  test(`the microphone gives the same record in both apps, ${name}`, async ({ browser }) => {
    const results = [];
    for (const dir of [LEGACY_DIR, NEW_DIR]) {
      const page = await device(browser, setup);
      await openApp(page, dir);
      await listenFor(page, 12);
      await expect(page.locator('#achados li >> nth=0')).toBeVisible();
      await button(page).click();
      await expect(record(page)).toBeVisible();
      results.push(await stored(page));
    }
    const [legacy, mine] = results;
    expect(mine?.records).toHaveLength(1);
    expect(mine?.records[0]).toMatchObject({ achados: expect.arrayContaining([]) });
    expect(mine).toEqual(legacy);
  });
}

for (const [name, setup] of [
  ['with a place', { place: true }],
  ['without a place', {}],
] as const) {
  test(`a file and the example give the same records in both apps, ${name}`, async ({
    browser,
  }) => {
    const results = [];
    for (const dir of [LEGACY_DIR, NEW_DIR]) {
      const page = await device(browser, setup);
      await openApp(page, dir);
      await page.locator('#arquivo').setInputFiles({
        name: 'brejo.mp3',
        mimeType: 'audio/mpeg',
        buffer: readFileSync(resolve(LEGACY_DIR, 'modelo/exemplo.mp3')),
      });
      await expect(record(page)).toBeVisible({ timeout: 120_000 });
      results.push(await stored(page));
    }
    const [legacy, mine] = results;
    expect(mine?.records).toHaveLength(1);
    expect(mine).toEqual(legacy);
  });
}

test('the example plays, is heard and is stored without counting', async ({ browser }) => {
  // The example plays through the AudioWorklet of the browser, which the fake one would replace.
  const page = await device(browser, { place: true, real: true });
  await openApp(page);
  await page.locator('#mais').click();
  await page.locator('#ouvir-exemplo').click();
  await expect(page.locator('#achados li >> nth=0')).toBeVisible({ timeout: 60_000 });
  await button(page).click();
  await expect(record(page)).toBeVisible();
  const { records, encounters } = await stored(page);
  expect(records).toMatchObject([{ origem: 'exemplo' }]);
  expect(encounters).toEqual([]);
});

test('each app opens and counts what the other stored, on the same address', async ({
  browser,
}) => {
  const page = await device(browser);
  const save = async (dir: string) => {
    await openApp(page, dir);
    await listenFor(page, 12);
    await button(page).click();
    await expect(record(page)).toBeVisible();
  };
  await save(LEGACY_DIR);
  // Only what is already in the album is counted by itself: the species heard is put there.
  const sci = await page.evaluate(
    () =>
      new Promise<string>((done, fail) => {
        const request = indexedDB.open('coaxo');
        request.onerror = () => fail(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const read = database.transaction('fichas').objectStore('fichas').getAll();
          read.onsuccess = () => {
            const sci = read.result[0].achados[0].sci as string;
            const write = database.transaction('encontros', 'readwrite');
            write.objectStore('encontros').add({ sci, quando: 1, lugar: null, como: 'visto' });
            write.oncomplete = () => {
              database.close();
              done(sci);
            };
          };
        };
      }),
  );
  for (const [from, to, total] of [
    [NEW_DIR, LEGACY_DIR, 2],
    [LEGACY_DIR, NEW_DIR, 3],
  ] as const) {
    await save(from);
    await openApp(page, to);
    await tab(page, 'gravacoes').click();
    await page.locator('#tela-gravacoes [data-gravacao] >> nth=0').click();
    await expect(record(page)).toBeVisible();
    await tab(page, 'album').click();
    await page.locator(`#tela-album [data-fig="${sci}"] >> nth=0`).click();
    await expect(page.locator('#tela-figurinha [data-anotar]')).toBeVisible();
    const { encounters } = await stored(page);
    expect(encounters).toHaveLength(total);
  }

  // The current app reads all of it to export the album, what the new one stored included.
  await openApp(page, LEGACY_DIR);
  await page.locator('#abrir-ajustes').click();
  await page.locator('#folha [data-exportar]').click();
  for (const line of ['3 encontros no álbum', '3 registros', '3 gravações']) {
    await expect(page.locator('#folha')).toContainText(line);
  }
});

test('tabs and the place wait for the listening to end; "back" ends it', async ({ browser }) => {
  const page = await device(browser, { place: true });
  await openApp(page);
  await listenFor(page, 5);
  await tab(page, 'perto').click();
  await expect(toast(page)).toHaveText('Pare a escuta antes de sair desta tela.');
  await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
  await page.getByRole('button', { name: 'Recife, PE' }).click();
  await expect(toast(page)).toHaveText('Pare a escuta antes de trocar de lugar.');
  await page.goBack();
  await expect(record(page)).toBeVisible();
  expect((await stored(page)).records).toHaveLength(1);
});

test('a recording that is too short is not stored', async ({ browser }) => {
  const page = await device(browser);
  await openApp(page);
  await listenFor(page, 1.5);
  await button(page).click();
  await expect(toast(page)).toHaveText(
    'Gravação curta demais. Deixe ouvindo pelo menos 3 segundos.',
  );
  await expect(page.locator('#tela-ouvir[data-estado="parado"]')).toBeVisible();
  expect((await stored(page)).records).toEqual([]);
});

test('says why the microphone did not open, and cancelling lets it go', async ({ browser }) => {
  const refused = await device(browser, { permission: 'NotAllowedError' });
  await openApp(refused);
  await button(refused).click();
  await expect(refused.getByRole('heading', { name: 'O microfone não abriu' })).toBeVisible();
  await expect(refused.getByText('O navegador não deu permissão.', { exact: false })).toBeVisible();

  const page = await device(browser, { permission: 'ask' });
  await openApp(page);
  await button(page).click();
  await expect(button(page)).toHaveText('Cancelar');
  await button(page).click();
  await expect(button(page)).toHaveText('Ouvir');
  await page.evaluate(() => window.__fake.allow());
  await expect
    .poll(() => page.evaluate(() => window.__fake.tracks.map((one) => one.readyState)))
    .toEqual(['ended']);
  await expect(page.locator('#tela-ouvir[data-estado="parado"]')).toBeVisible();
  expect((await stored(page)).records).toEqual([]);
});

test('with no space, the record stays in memory and cannot be deleted', async ({ browser }) => {
  const page = await device(browser, { place: true });
  await page.addInitScript(() => {
    const full = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    IDBObjectStore.prototype.add = full;
    IDBObjectStore.prototype.put = full;
  });
  await openApp(page);
  await listenFor(page, 5);
  await button(page).click();
  await expect(record(page)).toBeVisible();
  await expect(toast(page)).toHaveText(
    'Sem espaço para guardar. Esta gravação vai sumir ao fechar.',
  );
  await expect(page.getByRole('button', { name: 'Tocar' })).toBeEnabled();
  await expect(page.locator('#tela-gravacao [data-apagar]')).toHaveCount(0);
  expect(await page.evaluate(() => window.__fake.tracks.map((one) => one.readyState))).toEqual([
    'ended',
  ]);
});

// The cases of testes/testar_analise.mjs (10.4), and "Voltar". Each action is done as soon as
// "Ouvindo o arquivo" shows up, in the middle of the analysis.
const LATE_CLOSE = "sheet.dispatchEvent(new Event('close'));";
const CANCEL = "sheet.querySelector('[data-fechar]').click();";

for (const [name, action, saved] of [
  ['a late "close" of the sheet before does not stop it', LATE_CLOSE, true],
  ['"Cancelar" stops it', CANCEL, false],
  ['closing the sheet, as Esc does, stops it', 'sheet.close();', false],
  ['"Voltar" stops it', 'history.back();', false],
  [
    'another sheet opened before the "close" arrives does not undo the cancel',
    "sheet.close(); document.querySelector('#abrir-ajustes').click();",
    false,
  ],
  ['a late "close" before "Cancelar" does not disarm it', `${LATE_CLOSE}${CANCEL}`, false],
] as const) {
  test(`analyzing a file: ${name}`, async ({ browser }) => {
    const page = await device(browser);
    await openApp(page);
    // "Voltar" needs a screen to go back from.
    if (action === 'history.back();') {
      await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();
    }
    await page.evaluate((source) => {
      const sheet = document.querySelector('#folha') as HTMLDialogElement;
      const observer = new MutationObserver(() => {
        if (document.querySelector('#andamento') && sheet.open) {
          observer.disconnect();
          new Function('sheet', source)(sheet);
        }
      });
      observer.observe(sheet, { subtree: true, childList: true, attributes: true });
    }, action);
    await page.locator('#arquivo').setInputFiles({
      name: 'brejo.mp3',
      mimeType: 'audio/mpeg',
      buffer: readFileSync(resolve(LEGACY_DIR, 'modelo/exemplo.mp3')),
    });
    if (saved) {
      await expect(record(page)).toBeVisible({ timeout: 120_000 });
    } else {
      // Longer than the 38 windows of the file take.
      await page.waitForTimeout(20_000);
      await expect(record(page)).toBeHidden();
    }
    expect((await stored(page)).records).toHaveLength(saved ? 1 : 0);
  });
}

test('"Gravar o canto dele" gives the same records in both apps', async ({ browser }) => {
  const results = [];
  for (const dir of [LEGACY_DIR, NEW_DIR]) {
    const page = await device(browser);
    site.serveFrom(dir);
    await page.goto(`${site.address}nao-existe/`);
    await fillStorage(page);
    // The empty page where the data is written answers 404 on purpose.
    errors = [];
    await openApp(page, dir);
    await tab(page, 'gravacoes').click();
    // Record 4 has only a photo.
    await page.locator('#tela-gravacoes [data-gravacao="4"]').click();
    await page.locator('#tela-gravacao [data-gravar-junto]').click();
    await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
    await feed(page, 10);
    await button(page).click();
    await expect(record(page)).toBeVisible();
    await expect(page.locator('#tela-gravacao [data-gravar-junto]')).toHaveCount(0);
    results.push(await stored(page));
  }
  const [legacy, mine] = results;
  expect(mine).toEqual(legacy);
});
