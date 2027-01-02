// E11: "Conferir um nome" beside the current app. Both run their real model over the example of
// the app and over silence made here: no recording is added to the repository.
// "Ainda não dá" is only reached from the teaching (E12), so its scene comes with it.

import { mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { type Page, test } from '@playwright/test';
import { fillStorage, RECIFE, STORED_DATA, type StoredData } from '../stored-data.ts';
import { LAUNCH_OPTIONS } from './gathered.ts';
import { compareScenes, type Scene, type Size } from './harness.ts';

test.use({ launchOptions: LAUNCH_OPTIONS });

const SMALL: Size[] = [{ width: 320, height: 568 }];

const HERE = {
  ...STORED_DATA,
  records: [] as unknown as StoredData['records'],
  sounds: [],
  photos: [],
  encounters: [] as unknown as StoredData['encounters'],
  lessons: [],
  taught: [],
  preferences: { lugar: RECIFE },
} as StoredData;

// The date of the record is that of the file: written here with a fixed one, so that the two apps,
// which run at different moments, show the same minute.
const FOLDER = mkdtempSync(resolve(tmpdir(), 'coaxo-e11-'));
const WHEN = new Date('2026-12-31T18:00:00-03:00');

function dated(name: string, content: Buffer): string {
  const path = resolve(FOLDER, name);
  writeFileSync(path, content);
  utimesSync(path, WHEN, WHEN);
  return path;
}

const EXAMPLE = dated(
  'video.mp3',
  readFileSync(resolve(import.meta.dirname, '../../../legacy/modelo/exemplo.mp3')),
);

/** A WAV of silence, 16 bits at 32 kHz. */
function silence(seconds: number): string {
  const rate = 32000;
  const size = seconds * rate * 2;
  const wav = Buffer.alloc(44 + size);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + size, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(size, 40);
  return dated('video.wav', wav);
}

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    if (!document.querySelector('script[src*="/_next/"]')) {
      return document.readyState === 'complete';
    }
    const main = document.querySelector('main');
    return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
  });
}

/** Opens the app over the data of the test and goes to the search of "Conferir um nome". */
async function search(page: Page, typed = '') {
  await fillStorage(page, HERE);
  await page.reload();
  await hydrated(page);
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
  await page.click('#mais');
  await page.click('#conferir');
  await page.locator('#busca-nome').fill(typed);
  await page.mouse.move(0, 0);
  // The lazy pictures of the rows.
  await page.waitForTimeout(1500);
}

async function said(page: Page, typed: string, pick: string) {
  await search(page, typed);
  await page.click(pick);
  await page.locator('[data-conferir-ouvir]').waitFor();
  await page.mouse.move(0, 0);
}

/** The result of a file checked against the name. */
async function result(page: Page, typed: string, pick: string, sound: string) {
  await said(page, typed, pick);
  const chooser = page.waitForEvent('filechooser');
  await page.click('[data-conferir-arquivo]');
  await (await chooser).setFiles(sound);
  await page.locator('#tela-gravacao:not([hidden]) .veredito').waitFor({ timeout: 120_000 });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(2000);
}

const BOANS = '#nomes [data-era="Boana boans"]';
const ANY = '#nomes .cartao';

const scene = (name: string, steps: Scene['steps'], more: Partial<Scene> = {}): Scene => ({
  name,
  steps,
  model: 'ready',
  ...more,
});

const list = (page: Page) => search(page, 'perereca');
// "Bate"; "Não bate" with "outra"; "Pode ser" with "qual".
const right = (page: Page) => result(page, 'boana boans', BOANS, EXAMPLE);
const wrong = (page: Page) => result(page, 'sapo cururu', ANY, EXAMPLE);
const maybe = (page: Page) => result(page, 'rã-manteiga', ANY, silence(6));

const redLight = async (page: Page) => {
  await page.evaluate(() => document.documentElement.setAttribute('data-vermelha', ''));
  await page.waitForTimeout(500);
};

compareScenes('e11', [
  scene('search-empty', (page) => search(page)),
  scene('search-two-letters', (page) => search(page, 'ra')),
  scene('search-list', list),
  scene('search-any', (page) => search(page, 'sapo cururu')),
  scene('search-none', (page) => search(page, 'nome que não existe')),
  scene('said-one', (page) => said(page, 'boana boans', BOANS)),
  scene('said-many', (page) => said(page, 'sapo cururu', ANY)),
  scene('result-right', right, { wholeScreen: true }),
  scene('result-wrong', wrong, { wholeScreen: true }),
  scene('result-maybe', maybe, { wholeScreen: true }),
  scene('search-list-small', list, { sizes: SMALL }),
  scene('result-wrong-small', wrong, { sizes: SMALL, wholeScreen: true }),
  scene('search-list-red', async (page) => {
    await list(page);
    await redLight(page);
  }),
  scene('result-wrong-red', async (page) => {
    await wrong(page);
    await redLight(page);
  }),
]);
