// "Registros" and one record, in the browser (part P3 of E7). Nothing may be written.

import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { dumpStorage, fillStorage, STORED_DATA } from './stored-data';

const GONE = 'Este registro não está mais no aparelho.';
const NOT_LOOKED = 'Não consegui olhar a foto agora. Ela ficou guardada com a gravação.';
const NOT_MIGRATED = 'Esta parte ainda está sendo feita.';

// The photos of the database, told apart by size from the species thumbnails, which the app keeps.
const DEVICE_PHOTOS = STORED_DATA.photos.map(
  ({ file }) => statSync(resolve(import.meta.dirname, '../../legacy/fotos', file)).size,
);

test.use({ serviceWorkers: 'block' });

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  // Keeps every player and every file address, to see them stopped and given back.
  await page.addInitScript((devicePhotos) => {
    const kept = { players: [] as HTMLAudioElement[], addresses: new Set<string>() };
    Object.assign(window, { kept });
    const Player = window.Audio;
    window.Audio = class extends Player {
      constructor(src?: string) {
        super(src);
        kept.players.push(this);
      }
    };
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (file) => {
      const address = create(file);
      const blob = file as Blob;
      if (blob.type === 'audio/wav' || devicePhotos.includes(blob.size)) {
        kept.addresses.add(address);
      }
      return address;
    };
    URL.revokeObjectURL = (address) => {
      kept.addresses.delete(address);
      revoke(address);
    };
  }, DEVICE_PHOTOS);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const kept = (page: Page) =>
  page.evaluate(() => {
    const { players, addresses } = (
      window as unknown as {
        kept: { players: HTMLAudioElement[]; addresses: Set<string> };
      }
    ).kept;
    return {
      playing: players.filter((one) => !one.paused).length,
      addresses: addresses.size,
    };
  });

const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });

/** Fills the database on a page where no app runs, then opens the list. */
async function openRecords(page: Page): Promise<Record<string, string>> {
  await page.goto('/coaxo/nao-existe/');
  await fillStorage(page);
  const before = await dumpStorage(page);
  await page.goto('/coaxo/');
  await tab(page, 'Registros').click();
  await expect(page.locator('[data-gravacao]')).toHaveCount(STORED_DATA.records.length);
  return before;
}

const record = (page: Page) => page.locator('#tela-gravacao');
const openRecord = (page: Page, id: number) => page.locator(`[data-gravacao="${id}"]`).click();

test('the sound plays, pauses, moves by the drawing and by a moment, and stops on leaving', async ({
  page,
}) => {
  const before = await openRecords(page);
  await openRecord(page, 1);
  await expect(record(page).locator('h1')).toHaveText('2 espécies');
  await expect(record(page).locator('.onda canvas')).toBeVisible();
  const play = record(page).locator('[data-tocar]');
  const now = record(page).locator('[data-agora]');

  await record(page).locator('.momentos button').first().click();
  await expect(play).toHaveText('Pausar');
  await expect(now).not.toHaveText('0:00', { timeout: 5000 });
  await play.click();
  await expect(play).toHaveText('Tocar');

  const wave = record(page).locator('.onda');
  const box = (await wave.boundingBox()) as { width: number };
  await wave.click({ position: { x: box.width * 0.5, y: 60 } });
  await expect(play).toHaveText('Pausar');
  await expect(now).toHaveText(/0:0[345]/);
  const left = await record(page)
    .locator('.agulha')
    .evaluate((needle) => Number.parseFloat((needle as HTMLElement).style.left));
  expect(left).toBeGreaterThanOrEqual(50);
  expect((await kept(page)).playing).toBe(1);

  await record(page).locator('[data-voltar]').click();
  await expect(page.locator('[data-gravacao]').first()).toBeVisible();
  await expect.poll(async () => (await kept(page)).playing).toBe(0);

  // Leaving the list too, every address of a file of the device is given back.
  await tab(page, 'Descobrir').click();
  await expect.poll(async () => (await kept(page)).addresses).toBe(0);
  expect(await dumpStorage(page)).toEqual(before);
});

test('every record opens, its buttons to come only say so, and nothing is written', async ({
  page,
}) => {
  const before = await openRecords(page);
  for (const { id } of STORED_DATA.records) {
    await openRecord(page, id);
    await expect(record(page).locator('h1')).toBeVisible();
    await record(page).locator('[data-voltar]').click();
    await expect(page.locator('[data-gravacao]').first()).toBeVisible();
  }

  await openRecord(page, 7);
  await expect(page.locator('#recado')).toHaveText(NOT_LOOKED);
  await expect(record(page).locator('.onda')).toBeVisible();
  await expect(record(page).locator('.foto-registro')).toHaveCount(0);
  await record(page).locator('[data-voltar]').click();

  await openRecord(page, 5);
  await record(page).locator('[data-apagar]').click();
  await expect(page.locator('#recado')).toHaveText(NOT_MIGRATED);
  await expect(record(page).locator('[data-apagar]')).toHaveText('Apagar a gravação');

  // The whole photo, in the sheet.
  await expect(record(page).locator('.retrato-registro img')).toBeVisible();
  await record(page).locator('[data-ver-foto]').click();
  await expect(page.locator('#folha img.inteira')).toBeVisible();
  await page.locator('#folha [data-fechar]').click();

  // A species of the record opens its page, and "back" returns to the record.
  await record(page).locator('.linha').first().click();
  await expect(page.locator('#tela-especie')).toBeVisible();
  await page.goBack();
  await expect(record(page).locator('h1')).toBeVisible();
  expect(await dumpStorage(page)).toEqual(before);
});

// The stretch of testes/testar_app.mjs (lines 62-65), with the record already in the database.
test('the script of the current app: moment, pause, back and the list', async ({ page }) => {
  await openRecords(page);
  await openRecord(page, 1);
  await page.waitForSelector('#tela-gravacao:not([hidden]) .onda');
  await page.click('.momentos button');
  await page.waitForTimeout(1200);
  expect(await page.innerText('[data-tocar]')).toBe('Pausar');
  await page.click('[data-tocar]');
  await page.goBack();
  await tab(page, 'Registros').click();
  await page.waitForSelector('[data-gravacao]');
  await expect(page.locator('[data-gravacao]')).toHaveCount(STORED_DATA.records.length);
});

test('a record deleted in another tab says it is gone', async ({ page, context }) => {
  await openRecords(page);
  const other = await context.newPage();
  await other.goto('/coaxo/nao-existe/');
  await other.evaluate(
    () =>
      new Promise<void>((done) => {
        const request = indexedDB.open('coaxo', 3);
        request.onsuccess = () => {
          const current = request.result.transaction('fichas', 'readwrite');
          current.objectStore('fichas').delete(1);
          current.oncomplete = () => {
            request.result.close();
            done();
          };
        };
      }),
  );
  await openRecord(page, 1);
  await expect(record(page).getByText(GONE)).toBeVisible();
  await record(page).locator('[data-voltar]').click();
  await expect(page.locator('[data-gravacao]')).toHaveCount(STORED_DATA.records.length - 1);
});

test('without records, the list says where they will be', async ({ page }) => {
  await page.goto('/coaxo/');
  await tab(page, 'Registros').click();
  await expect(page.locator('#gravacoes .vazio')).toHaveText(
    'Suas gravações e fotos aparecem aqui, guardadas só neste aparelho.',
  );
});
