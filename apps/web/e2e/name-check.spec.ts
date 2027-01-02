// "Conferir um nome" (E11) in the browser: the same verdict as the current app, and nothing of
// the sound of other people on the device.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { feed, installMicrophone } from './fake-microphone';
import { dumpStorage, fillStorage, RECIFE, STORED_DATA, type StoredData } from './stored-data';
import { LEGACY_DIR, NEW_DIR, type SwitchableSite, startSwitchableSite } from './switchable-site';

// The models are downloaded and run many times.
test.describe.configure({ timeout: 300_000 });

const EXAMPLE = {
  name: 'video.mp3',
  mimeType: 'audio/mpeg',
  buffer: readFileSync(resolve(LEGACY_DIR, 'modelo/exemplo.mp3')),
};

/** A WAV of silence, 16 bits at 32 kHz. */
function silence(seconds: number) {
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
  return { name: 'nada.wav', mimeType: 'audio/wav', buffer: wav };
}

type Sound = typeof EXAMPLE;
type Said = { typed: string; pick: string };

// "Não bate" with the example, which has a Boana boans.
const CURURU: Said = { typed: 'sapo cururu', pick: '#nomes .cartao' };
const BOANS: Said = { typed: 'boana boans', pick: '#nomes [data-era="Boana boans"]' };
// With silence: a species the app hardly knows, and a name of two where one is like that.
const LITTLE: Said = {
  typed: 'Adelophryne baturitensis',
  pick: '#nomes [data-era="Adelophryne baturitensis"]',
};
const MANTEIGA: Said = { typed: 'rã-manteiga', pick: '#nomes .cartao' };

const EMPTY: StoredData = {
  ...STORED_DATA,
  records: [] as unknown as StoredData['records'],
  sounds: [],
  photos: [],
  encounters: [] as unknown as StoredData['encounters'],
  lessons: [],
  taught: [],
};

let site: SwitchableSite;
let errors: string[];
let asked: { method: string; url: string }[];
let contexts: BrowserContext[];

test.beforeEach(async () => {
  site = await startSwitchableSite(NEW_DIR);
  errors = [];
  asked = [];
  contexts = [];
});

test.afterEach(async () => {
  expect(errors).toEqual([]);
  // Only files are asked for, and no address carries the name, the sound or the place.
  expect(
    asked.filter(
      ({ method, url }) =>
        method !== 'GET' || /cururu|manteiga|baturitensis|video\.mp3|-8\.05/i.test(url),
    ),
  ).toEqual([]);
  await Promise.all(contexts.map((context) => context.close()));
  await site.close();
});

// Where the Boana boans of the example is expected, so that hearing it counts in the album.
const MANAUS = { nome: 'Manaus, AM', lat: -3.1, lon: -60.02 };

// Only a species already in the album counts by itself when it is heard.
const COLLECTED: StoredData = {
  ...EMPTY,
  encounters: [
    { id: 1, sci: 'Boana boans', quando: 1, lugar: null, como: 'visto', situacao: null },
  ] as unknown as StoredData['encounters'],
};

type Setup = {
  place?: boolean | typeof MANAUS;
  data?: StoredData;
  serviceWorkers?: 'allow' | 'block';
};

/** One app, open over the given data, with the fake microphone. */
async function open(
  browser: Browser,
  dir: string,
  { place = true, data = EMPTY, serviceWorkers = 'block' }: Setup = {},
): Promise<Page> {
  const context = await browser.newContext({ serviceWorkers, locale: 'pt-BR' });
  contexts.push(context);
  await installMicrophone(context);
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  context.on('request', (request) => {
    asked.push({ method: request.method(), url: decodeURIComponent(request.url()) });
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  site.serveFrom(dir);
  await page.goto(site.address);
  const lugar = place === true ? RECIFE : place;
  await fillStorage(page, { ...data, preferences: lugar ? { lugar } : {} });
  await ready(page);
  return page;
}

async function ready(page: Page): Promise<void> {
  await page.reload();
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
  await expect(page.locator('#botao')).toBeEnabled();
}

/** From any tab to the sheet "Conferir …" of what was said. */
async function say(page: Page, { typed, pick }: Said): Promise<void> {
  await page.locator('nav [data-tela="ouvir"]').click();
  await page.locator('#mais').click();
  await page.locator('#conferir').click();
  await expect(page.locator('#busca-nome')).toBeFocused();
  await page.locator('#busca-nome').fill(typed);
  await page.locator(pick).click();
}

async function choose(page: Page, button: string, sound: Sound): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.locator(button).click();
  await (await chooser).setFiles(sound);
}

/** The title and the frame of the verdict, as read on the screen. */
async function verdict(page: Page): Promise<string> {
  const frame = page.locator('#tela-gravacao:not([hidden]) .veredito');
  await expect(frame).toBeVisible({ timeout: 120_000 });
  const title = await page.locator('#tela-gravacao h1').innerText();
  return `${title}. ${(await frame.innerText()).replace(/\s+/g, ' ')}`;
}

async function checkFile(page: Page, said: Said, sound: Sound): Promise<string> {
  await say(page, said);
  await choose(page, '[data-conferir-arquivo]', sound);
  return verdict(page);
}

async function checkMicrophone(page: Page, said: Said): Promise<string> {
  await say(page, said);
  await page.locator('[data-conferir-ouvir]').click();
  await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
  await expect(page.locator('#fotografar')).toBeHidden();
  await feed(page, 12);
  await page.locator('#botao').click();
  return verdict(page);
}

for (const [name, place] of [
  ['with a place', true],
  ['without a place', false],
] as const) {
  test(`the same sound and name give the same verdict in both apps, ${name}`, async ({
    browser,
  }) => {
    const results = [];
    for (const dir of [LEGACY_DIR, NEW_DIR]) {
      const page = await open(browser, dir, { place });
      results.push([
        await checkFile(page, CURURU, EXAMPLE),
        await checkFile(page, BOANS, EXAMPLE),
        await checkFile(page, LITTLE, silence(6)),
        await checkFile(page, MANTEIGA, silence(6)),
        await checkFile(page, MANTEIGA, EXAMPLE),
        await checkMicrophone(page, CURURU),
        await checkMicrophone(page, BOANS),
      ]);
    }
    const [legacy, mine] = results;
    expect(mine).toEqual(legacy);
    expect(mine?.[0]).toMatch(/^Não bate\..*Boana boans/);
    expect(mine?.[1]).toMatch(/^Bate\./);
    expect(mine?.[2]).toMatch(/^Pode ser\./);
    expect(mine?.[3]).toMatch(/^Pode ser\..*O mais parecido foi Rã-manteiga\./);
    expect(mine?.[5]).toMatch(/^Não bate\./);
    expect(mine?.[6]).toMatch(/^Bate\./);
  });
}

test('the database is the same before and after checking, whatever happens', async ({
  browser,
}) => {
  const page = await open(browser, NEW_DIR, { data: STORED_DATA });
  const before = await dumpStorage(page);

  expect(await checkFile(page, BOANS, EXAMPLE)).toMatch(/^Bate/);
  await expect(page.locator('#tela-gravacao')).toContainText(
    'O som desta conferência não fica guardado.',
  );
  await expect(
    page.locator('#tela-gravacao').locator('[data-apagar], [data-colar], [data-juntar-foto]'),
  ).toHaveCount(0);
  expect(await checkFile(page, LITTLE, silence(6))).toMatch(/^Pode ser/);
  expect(await checkFile(page, CURURU, EXAMPLE)).toMatch(/^Não bate/);
  expect(await checkMicrophone(page, BOANS)).toMatch(/^Bate/);

  // The buttons to come only say so.
  await page.locator('[data-baixar]').click();
  await expect(page.locator('#recado')).toContainText('Esta parte ainda está sendo feita.');

  // Cancelled in the middle of a long file.
  await say(page, BOANS);
  await choose(page, '[data-conferir-arquivo]', silence(600));
  await page.locator('#andamento').waitFor();
  await page.locator('#folha [data-fechar]').click();

  // Too short a file and one that does not open; the sheet stays.
  for (const sound of [silence(0), { ...EXAMPLE, buffer: Buffer.from('not a sound') }]) {
    await say(page, BOANS);
    await choose(page, '[data-conferir-arquivo]', sound);
    await expect(page.locator('#recado')).toContainText(/curto demais|Não consegui abrir/);
    await expect(page.locator('[data-conferir-arquivo]')).toBeVisible();
    await page.keyboard.press('Escape');
  }

  // Cancelled before a recording long enough.
  await say(page, BOANS);
  await page.locator('[data-conferir-ouvir]').click();
  await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
  await page.locator('#botao').click();
  await expect(page.locator('#recado')).toContainText('Gravação curta demais.');

  expect(await dumpStorage(page)).toEqual(before);
});

const count = async (page: Page) => {
  const stores = await dumpStorage(page);
  return {
    records: (JSON.parse(stores.fichas as string)[0] as unknown[]).length,
    encounters: (JSON.parse(stores.encontros as string)[0] as unknown[]).length,
  };
};

test('a check does not carry over to what is heard or opened next', async ({ browser }) => {
  const page = await open(browser, NEW_DIR, { place: MANAUS, data: COLLECTED });
  await checkMicrophone(page, BOANS);
  expect(await count(page)).toEqual({ records: 0, encounters: 1 });

  // The next listening is stored and counts in the album.
  await page.locator('nav [data-tela="ouvir"]').click();
  await page.locator('#botao').click();
  await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
  await feed(page, 12);
  await page.locator('#botao').click();
  await expect(page.locator('#tela-gravacao:not([hidden]) [data-apagar]')).toBeVisible();
  await expect.poll(() => count(page)).toEqual({ records: 1, encounters: 2 });

  // A chooser given up: "Abrir uma gravação" stores again.
  await say(page, BOANS);
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-conferir-arquivo]').click();
  await chooser;
  await page.keyboard.press('Escape');
  await page.locator('#mais').click();
  await choose(page, '#abrir-arquivo', EXAMPLE);
  await expect(page.locator('#tela-gravacao:not([hidden]) [data-apagar]')).toBeVisible({
    timeout: 120_000,
  });
  await expect.poll(async () => (await count(page)).records).toBe(2);
});

test('a check works with no internet', async ({ browser }) => {
  const page = await open(browser, NEW_DIR, { serviceWorkers: 'allow' });
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The second opening with internet keeps the models.
  await ready(page);
  await site.cut(page.context(), true);
  await ready(page);

  expect(await checkFile(page, BOANS, EXAMPLE)).toMatch(/^Bate/);
});
