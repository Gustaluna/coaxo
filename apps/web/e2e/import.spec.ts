// "Importar um álbum" (E7b): the new app takes the files the current one exports, in the same
// browser or another, and the current app then reads what came in. All the data is invented.

import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site.ts';
import {
  closeArchive,
  exportParts,
  media,
  openArchive,
  snapshot,
  zip,
} from '../tests/backup/make-zip.ts';
import { fakeAnswer } from './fake-internet';
import { feed, installMicrophone } from './fake-microphone';
import { dumpStorage, fillStorage, STORED_DATA, type StoredData } from './stored-data';

// The data of the other tests, with the two things the app always writes and they leave out: how
// many recordings a taught species has, and at least one species in what the model saw.
const REAL_DATA: StoredData = {
  ...STORED_DATA,
  records: STORED_DATA.records.map((record) => ({
    ...record,
    fotos: record.fotos.map((photo) =>
      'olhar' in photo && !photo.olhar.especies.length
        ? { ...photo, olhar: { ...photo.olhar, especies: [['Boana faber', 0.01]] } }
        : photo,
    ),
  })) as StoredData['records'],
  taught: STORED_DATA.taught.map((species) => ({ ...species, am: 1 })),
};

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_DIR = resolve(import.meta.dirname, '../../../_site');
const EXAMPLE = resolve(import.meta.dirname, '../../../testes/exemplos/backup-v1.zip');

const NOTHING_NEW = 'Tudo o que está neste arquivo já está aqui.';

// The same origin serves both apps: a service worker would answer for the other one.
test.use({ serviceWorkers: 'block' });
test.describe.configure({ timeout: 180_000 });

let site: SiteServer;
let address: string;

test.beforeAll(async () => {
  site = await startSiteServer({ siteDir: NEW_DIR, port: 0 });
  address = `http://127.0.0.1:${(site.server.address() as AddressInfo).port}/coaxo/`;
});

test.afterAll(async () => {
  site.server.closeAllConnections();
  await new Promise((done) => site.server.close(done));
});

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function openNew(page: Page): Promise<void> {
  site.serveFrom(NEW_DIR);
  await page.goto(address, { waitUntil: 'load' });
  await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
}

async function openLegacy(page: Page): Promise<void> {
  site.serveFrom(LEGACY_DIR);
  await page.goto(address, { waitUntil: 'load' });
  await page.locator('body[data-pronto]').waitFor({ timeout: 90_000 });
}

const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });
const sheet = (page: Page) => page.locator('#folha');
const heading = (page: Page, name: string) => sheet(page).getByRole('heading', { name });

async function openImport(page: Page): Promise<void> {
  await page.click('#abrir-ajustes');
  await page.click('[data-importar]');
  await expect(heading(page, 'Importar um álbum')).toBeVisible();
}

type Upload = { name: string; mimeType: string; buffer: Buffer };

const upload = async (blob: Blob, i = 0): Promise<Upload> => ({
  name: `file-${i}.zip`,
  mimeType: 'application/zip',
  buffer: Buffer.from(await blob.arrayBuffer()),
});

async function choose(page: Page, files: Blob[]): Promise<void> {
  await openImport(page);
  await sheet(page)
    .locator('input[type=file]')
    .setInputFiles(await Promise.all(files.map(upload)));
}

/** Chooses, confirms and closes; gives the text of the last sheet. */
async function bring(page: Page, files: Blob[]): Promise<string> {
  await choose(page, files);
  await expect(heading(page, 'O que há no arquivo')).toBeVisible();
  await page.click('[data-confirmar]');
  await expect(heading(page, 'Pronto')).toBeVisible();
  const text = await sheet(page).innerText();
  await sheet(page).getByRole('button', { name: 'Fechar' }).click();
  return text;
}

async function expectNothingNew(page: Page, files: Blob[]): Promise<void> {
  await choose(page, files);
  await expect(sheet(page)).toContainText(NOTHING_NEW);
  await expect(page.locator('[data-confirmar]')).toHaveCount(0);
  await sheet(page).getByRole('button', { name: 'Fechar' }).click();
}

const preferences = (page: Page) =>
  page.evaluate(() => JSON.stringify(Object.entries({ ...localStorage }).sort()));

const everything = async (page: Page) => ({
  stores: await dumpStorage(page),
  preferences: await preferences(page),
});

/** An empty device, on a page of the same origin where no app runs. */
async function emptyDevice(page: Page): Promise<void> {
  site.serveFrom(NEW_DIR);
  await page.goto(`${address}nao-existe/`);
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((done) => {
      indexedDB.deleteDatabase('coaxo').onsuccess = done;
    });
  });
}

/** The export of the current app, of what is in this browser; one file for each part. */
async function legacyExport(page: Page, limits: Record<string, number> = {}): Promise<Blob[]> {
  site.serveFrom(LEGACY_DIR);
  await page.goto(`${address}nao-existe/`);
  const parts = await page.evaluate(`(async () => {
    const [{ retrato }, { prepareExport, readPreferences }] = await Promise.all(
      ['gravacoes', 'album-export'].map((name) => import('/coaxo/' + name + '.js')));
    const { parts } = await prepareExport({ snapshot: await retrato(),
      preferences: readPreferences(localStorage), appVersion: '10.2', now: Date.now(),
      ...${JSON.stringify(limits)} });
    return Promise.all(parts.map(async (part) => {
      const reader = new FileReader();
      reader.readAsDataURL(part.build());
      await new Promise((done) => { reader.onload = done; });
      return reader.result.split(',')[1];
    }));
  })()`);
  return (parts as string[]).map((text) => new Blob([Buffer.from(text, 'base64')]));
}

/** What is stored, with each link replaced by what it points to, so that numbers do not count. */
const contents = (page: Page) =>
  page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((done) => {
      const request = indexedDB.open('coaxo', 3);
      request.onsuccess = () => done(request.result);
    });
    const read = <T>(request: IDBRequest<T>) =>
      new Promise<T>((done) => {
        request.onsuccess = () => done(request.result);
      });
    const all = async (name: string) => {
      const store = database.transaction(name).objectStore(name);
      const [keys, values] = await Promise.all([read(store.getAllKeys()), read(store.getAll())]);
      // biome-ignore lint/suspicious/noExplicitAny: whatever was stored
      return new Map<unknown, any>(keys.map((key, i) => [key, values[i]]));
    };
    const [fichas, sons, fotos, encontros, licoes, ensinadas] = await Promise.all(
      ['fichas', 'sons', 'fotos', 'encontros', 'licoes', 'ensinadas'].map(all),
    );
    database.close();
    const bytes = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())].join(',');
    const photo = async (id: unknown) => {
      const found = fotos?.get(id);
      return found
        ? [await bytes(found.corte), await bytes(found.inteira), JSON.stringify(found.de ?? null)]
        : null;
    };
    const records = await Promise.all(
      [...(fichas ?? [])].map(async ([key, { id: _, fotos: photos, ...value }]) => {
        const sound = sons?.get(key);
        return JSON.stringify([
          value,
          sound ? await bytes(sound) : null,
          await Promise.all((photos ?? []).map((one: { id: unknown }) => photo(one.id))),
        ]);
      }),
    );
    const meetings = await Promise.all(
      [...(encontros ?? [])].map(async ([, { id: _, gravacao, foto, ...value }]) =>
        JSON.stringify([value, fichas?.get(gravacao)?.quando ?? null, await photo(foto)]),
      ),
    );
    const covers = JSON.parse(localStorage.getItem('coaxo-capas') ?? '{}');
    return {
      records: records.sort(),
      meetings: meetings.sort(),
      photos: (await Promise.all([...(fotos?.keys() ?? [])].map(photo)))
        .map((one) => JSON.stringify(one))
        .sort(),
      lessons: [...(licoes?.values() ?? [])]
        .map(({ id: _, x, ...value }) => JSON.stringify([value, [...x]]))
        .sort(),
      taught: [...(ensinadas?.values() ?? [])].map((one) => JSON.stringify(one)).sort(),
      covers: await Promise.all(
        Object.entries(covers)
          .sort()
          .map(async ([sci, id]) => [sci, id === 'app' ? id : await photo(id)]),
      ),
    };
  });

const example = () => new Blob([readFileSync(EXAMPLE)]);

test('the example comes into a clean browser once, and the current app reads it', async ({
  page,
}) => {
  await emptyDevice(page);
  await openNew(page);
  await tab(page, 'Registros').click();
  await choose(page, [example()]);
  for (const line of [
    '3 encontros no álbum, 3 novos',
    '3 registros, 3 novos',
    '1 gravação, 1 nova',
    '2 fotos, 2 novas',
    '4 cantos ensinados, de 3 espécies, 4 novos',
    'Quando o arquivo foi feito, não deu para ler 1 gravação.',
  ]) {
    await expect(sheet(page)).toContainText(line);
  }
  await page.click('[data-confirmar]');
  await expect(heading(page, 'Pronto')).toBeVisible();
  await expect(sheet(page)).toContainText('Entrou:');
  await sheet(page).getByRole('button', { name: 'Fechar' }).click();
  // Without reloading: the list under the sheet shows what came in.
  await expect(page.locator('#gravacoes [data-gravacao]')).toHaveCount(3);
  await tab(page, 'Álbum').click();
  await expect(page.locator('#tela-album .fase b')).toHaveText('3');
  const after = await everything(page);

  await expectNothingNew(page, [example()]);
  expect(await everything(page)).toEqual(after);

  await openLegacy(page);
  await tab(page, 'Registros').click();
  await expect(page.locator('#gravacoes [data-gravacao]')).toHaveCount(3);
  // The newest is first: the one with the sound is the last.
  await page.locator('#gravacoes [data-gravacao]').last().click();
  await page.click('#tela-gravacao [data-tocar]');
  await expect(page.locator('#tela-gravacao [data-tocar]')).toHaveText(/Pausar|Tocar/);
  await expect(page.locator('#tela-gravacao h1')).toBeVisible();
  await tab(page, 'Álbum').click();
  await expect(page.locator('#tela-album .fase b')).toHaveText('3');
  for (const sci of ['Boana boans', 'Boana faber', 'Scinax x-signatus']) {
    await tab(page, 'Álbum').click();
    await page.locator(`#tela-album .figurinha[data-fig="${sci}"]`).first().click();
    await expect(page.locator('#tela-figurinha .encontros li')).toHaveCount(1);
  }

  // What the current app exports from it brings nothing new.
  const again = await legacyExport(page);
  await openNew(page);
  await expectNothingNew(page, again);
  expect((await everything(page)).stores).toEqual(after.stores);
});

test('the place that comes in counts the region again, without reloading', async ({ page }) => {
  await emptyDevice(page);
  await openNew(page);
  const place = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };
  await bring(page, [await closeArchive(await openArchive(snapshot(), { lugar: place }))]);
  await tab(page, 'Por perto').click();
  await expect(page.locator('#conta')).toContainText('Em Recife, PE');
  await tab(page, 'Álbum').click();
  await expect(page.locator('#tela-album .figurinha').first()).toBeVisible();
  await expect(page.locator('#tela-album')).not.toContainText('0 de 0');
});

test('an export of this same browser brings nothing new', async ({ page }) => {
  await emptyDevice(page);
  await fillStorage(page, REAL_DATA);
  const files = await legacyExport(page);
  await openNew(page);
  const before = await everything(page);
  await choose(page, files);
  await expect(sheet(page)).toContainText(NOTHING_NEW);
  await expect(page.locator('[data-confirmar]')).toHaveCount(0);
  await expect(sheet(page).locator('.alerta')).toHaveCount(0);
  expect(await everything(page)).toEqual(before);
});

test('the parts give the same in any order', async ({ page }) => {
  await emptyDevice(page);
  await fillStorage(page, REAL_DATA);
  const [whole] = await legacyExport(page);
  const parts = await legacyExport(page, { maxPartBytes: 400_000 });
  expect(parts.length).toBeGreaterThanOrEqual(3);

  const imported = async (steps: Blob[][]) => {
    await emptyDevice(page);
    await openNew(page);
    for (const files of steps) {
      await bring(page, files);
    }
    return contents(page);
  };
  const atOnce = await imported([[whole as Blob]]);
  const rest = parts.slice(0, 2);
  const others = parts.slice(2);
  expect(await imported(parts.map((part) => [part]))).toEqual(atOnce);
  expect(await imported([others, rest])).toEqual(atOnce);
  expect(await imported([parts])).toEqual(atOnce);
  await expectNothingNew(page, parts);
});

test('a failure in any store, or no space, changes nothing', async ({ page }) => {
  await emptyDevice(page);
  await openNew(page);
  // Something already there, that the import would fill: a record of the example with no sound.
  await bring(page, [example()]);
  await page.evaluate(async () => {
    localStorage.removeItem('coaxo-escopo');
    const database = await new Promise<IDBDatabase>((done) => {
      const request = indexedDB.open('coaxo');
      request.onsuccess = () => done(request.result);
    });
    const current = database.transaction(['sons', 'encontros', 'licoes', 'ensinadas'], 'readwrite');
    for (const name of ['sons', 'encontros', 'licoes', 'ensinadas']) {
      current.objectStore(name).clear();
    }
    await new Promise((done) => {
      current.oncomplete = done;
    });
    database.close();
  });
  await page.reload({ waitUntil: 'load' });
  const before = await everything(page);

  for (const store of ['sons', 'encontros', 'licoes', 'ensinadas', 'quota']) {
    await page.evaluate((failing) => {
      const add = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function (value: unknown, key?: IDBValidKey) {
        if (this.name === failing) {
          throw new Error('forced');
        }
        // The last write of all, as a disk that is full.
        if (failing === 'quota' && this.name === 'ensinadas') {
          throw new DOMException('full', 'QuotaExceededError');
        }
        return add.call(this, value, key);
      };
      window.addEventListener('restore', () => {
        IDBObjectStore.prototype.add = add;
      });
    }, store);
    await choose(page, [example()]);
    await page.click('[data-confirmar]');
    await expect(sheet(page).getByRole('alert')).toContainText(
      store === 'quota' ? 'Não há espaço neste aparelho' : 'Não consegui importar.',
    );
    await sheet(page).getByRole('button', { name: 'Fechar' }).click();
    await page.evaluate(() => window.dispatchEvent(new Event('restore')));
    expect(await everything(page), store).toEqual(before);
  }
});

test('each file that is refused says why, and changes nothing', async ({ page }) => {
  await emptyDevice(page);
  await openNew(page);
  const newer = await openArchive();
  newer.backup.version = 2;
  const [one, other] = [await openArchive(), await openArchive()];
  const [whole] = await exportParts(snapshot());
  const cases: [string, Blob[]][] = [
    ['Este não é um arquivo do Coaxo.', [await zip([['a.txt', media('oi')]])]],
    ['Este arquivo é de uma versão mais nova do Coaxo.', [await closeArchive(newer)]],
    ['O arquivo está incompleto ou foi mudado.', [(whole as Blob).slice(0, 500)]],
    [
      'Estes arquivos são de cópias diferentes.',
      [await closeArchive(one), await closeArchive(other)],
    ],
  ];
  const before = await everything(page);
  for (const [message, files] of cases) {
    await choose(page, files);
    await expect(sheet(page).getByRole('alert')).toContainText(message);
    await sheet(page).getByRole('button', { name: 'Fechar' }).click();
  }
  expect(await everything(page)).toEqual(before);
});

/** Keeps a writing transaction open, so that the one of the import waits behind it. */
const holdWriting = (page: Page) =>
  page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((done) => {
      const request = indexedDB.open('coaxo', 3);
      request.onsuccess = () => done(request.result);
    });
    const store = database.transaction('fichas', 'readwrite').objectStore('fichas');
    let held = true;
    window.addEventListener('go', () => {
      held = false;
    });
    // A transaction lives while it has a request on the way.
    const again = () => {
      store.count().onsuccess = () => (held ? again() : database.close());
    };
    again();
  });

const releaseWriting = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('go')));

test('closing stops the reading; during the writing it only hides', async ({ page }) => {
  await emptyDevice(page);
  await openNew(page);
  const before = await everything(page);

  await openImport(page);
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();

  // The checking waits until the sheet is closed.
  await page.evaluate(() => {
    const read = Blob.prototype.arrayBuffer;
    const held = new Promise<void>((done) => window.addEventListener('go', () => done()));
    Blob.prototype.arrayBuffer = async function () {
      await held;
      return read.call(this);
    };
    window.addEventListener('go', () => {
      Blob.prototype.arrayBuffer = read;
    });
  });
  await choose(page, [example()]);
  await expect(heading(page, 'Conferindo o arquivo')).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Cancelar' }).click();
  await expect(sheet(page)).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event('go')));

  await choose(page, [example()]);
  await expect(heading(page, 'O que há no arquivo')).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Fechar' }).click();
  expect(await everything(page)).toEqual(before);

  // Two taps import once, and closing during the writing still finishes it.
  await choose(page, [example()]);
  await expect(heading(page, 'O que há no arquivo')).toBeVisible();
  await holdWriting(page);
  await page.locator('[data-confirmar]').evaluate((button: HTMLElement) => {
    button.click();
    button.click();
  });
  await expect(heading(page, 'Importando')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await releaseWriting(page);
  await expect(page.locator('#recado')).toHaveText('Álbum importado.');
  await expect(sheet(page)).toBeHidden();
  await expectNothingNew(page, [example()]);
});

// The dialog closes before its close event arrives: the writing may end in between.
for (const { name, fails, message } of [
  { name: 'the notice', fails: false, message: 'Álbum importado.' },
  { name: 'the error', fails: true, message: 'Não consegui importar.' },
]) {
  test(`${name} of a writing that ends before the close event is not lost`, async ({ page }) => {
    await emptyDevice(page);
    await openNew(page);
    await choose(page, [example()]);
    await expect(heading(page, 'O que há no arquivo')).toBeVisible();
    await holdWriting(page);
    await page.evaluate((fails) => {
      // The event that has not arrived yet.
      document
        .querySelector('#folha')
        ?.addEventListener('close', (event) => event.stopImmediatePropagation(), true);
      if (fails) {
        IDBObjectStore.prototype.add = () => {
          throw new Error('invented failure');
        };
      }
    }, fails);
    await page.click('[data-confirmar]');
    await expect(heading(page, 'Importando')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    await releaseWriting(page);
    await expect(page.locator('#recado')).toContainText(message);
  });
}

test('code hidden in the texts of a file never runs, in either app', async ({ page }) => {
  const code = '"><img src=x onerror="window.ran=1">';
  const data = snapshot();
  const [record] = data.fichas as { value: Record<string, unknown> }[];
  const [meeting] = data.encontros as { value: Record<string, unknown> }[];
  Object.assign(record?.value as object, {
    titulo: code,
    resumo: code,
    parece: code,
    barulho: code,
    conferir: { bate: 'sim', texto: code, motivo: code, qual: code, outra: code, sci: code },
    lugar: { nome: code, lat: 1, lon: 1 },
  });
  Object.assign(meeting?.value as object, {
    // A name has to begin with a capital letter to come in at all.
    sci: `Boana ${code}`,
    lugar: { nome: code, lat: 1, lon: 1 },
    situacao: code,
    certeza: { pct: 50, texto: code },
  });
  const files = await exportParts(data, { preferences: { lugar: { nome: code, lat: 1, lon: 1 } } });

  await emptyDevice(page);
  await openNew(page);
  await bring(page, files);
  const visit = async () => {
    await tab(page, 'Registros').click();
    await page.locator('#gravacoes [data-gravacao]').first().click();
    await expect(page.locator('#tela-gravacao h1')).toBeVisible();
    await tab(page, 'Álbum').click();
    await page.locator('#tela-album [data-escopo=minhas]').click();
    await page.locator('#tela-album .figurinha.colada').first().click();
    await expect(page.locator('#tela-figurinha .encontros li')).toHaveCount(1);
    await page.click('#abrir-ajustes');
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => 'ran' in window)).toBe(false);
  };
  await visit();
  await openLegacy(page);
  await visit();
  await page.click('#abrir-ajustes');
  await page.click('[data-ensinadas]');
  await expect(heading(page, 'O que eu ensinei')).toBeVisible();
  expect(await page.evaluate(() => 'ran' in window)).toBe(false);
});

// Where the import and the listening meet.

/** The new app, ready to hear the fake microphone. */
async function openToListen(page: Page): Promise<void> {
  await openNew(page);
  await expect(page.locator('#botao')).toBeEnabled();
}

async function listen(page: Page): Promise<void> {
  await page.locator('#botao').click();
  await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
  await feed(page, 12);
}

async function stopAndSave(page: Page): Promise<void> {
  await page.locator('#botao').click();
  await expect(page.locator('#tela-gravacao [data-baixar]')).toBeVisible();
}

/** The values of one store. */
async function rows(page: Page, store: string): Promise<unknown[]> {
  const [, values] = JSON.parse((await dumpStorage(page))[store] as string);
  return values;
}

const speciesMet = async (page: Page) =>
  (await rows(page, 'encontros')).map((one) => (one as { sci: string }).sci).sort();

/** An export with one sighting of each of three species; the example of the app is the first. */
async function threeSpecies(): Promise<Blob> {
  const data = snapshot();
  Object.assign(data, { fichas: [], sons: [], fotos: [] });
  data.encontros = ['Boana boans', 'Boana faber', 'Scinax x-signatus'].map((sci, i) => ({
    key: i + 1,
    value: { id: i + 1, sci, quando: i + 1, lugar: null, como: 'visto' },
  }));
  const [file] = await exportParts(data);
  return file as Blob;
}

test('while listening, the button only warns, and the recording is kept', async ({ page }) => {
  await installMicrophone(page);
  await emptyDevice(page);
  await openToListen(page);
  await listen(page);
  await page.click('#abrir-ajustes');
  await page.click('[data-importar]');
  await expect(page.locator('#recado')).toHaveText('Pare a escuta antes de importar.');
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('#tela-ouvir[data-estado="ouvindo"]')).toBeVisible();
  await stopAndSave(page);
  expect(await rows(page, 'fichas')).toHaveLength(1);
});

test('a species that came in counts one more meeting when it is heard', async ({ page }) => {
  await installMicrophone(page);
  await emptyDevice(page);
  await openToListen(page);
  await bring(page, [await threeSpecies()]);
  await listen(page);
  await stopAndSave(page);
  await tab(page, 'Álbum').click();
  await expect(page.locator('#tela-album .fase b')).toHaveText('3');
  expect(await speciesMet(page)).toEqual([
    'Boana boans',
    'Boana boans',
    'Boana faber',
    'Scinax x-signatus',
  ]);
});

test('a recording made here, exported by the current app, is already here', async ({ page }) => {
  await installMicrophone(page);
  await emptyDevice(page);
  await openToListen(page);
  await listen(page);
  await stopAndSave(page);
  const files = await legacyExport(page);
  await openNew(page);
  const before = await everything(page);
  await expectNothingNew(page, files);
  expect(await everything(page)).toEqual(before);
});

test('recording in one tab while another imports keeps both', async ({ page }) => {
  await installMicrophone(page);
  await emptyDevice(page);
  await openToListen(page);
  await listen(page);
  const other = await page.context().newPage();
  other.on('pageerror', (error) => errors.push(String(error)));
  await other.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  await openNew(other);
  await choose(other, [await threeSpecies()]);
  await expect(heading(other, 'O que há no arquivo')).toBeVisible();
  // Both writings wait on the same lock, and go one after the other.
  await holdWriting(other);
  await other.click('[data-confirmar]');
  await expect(heading(other, 'Importando')).toBeVisible();
  await page.locator('#botao').click();
  await releaseWriting(other);
  await expect(heading(other, 'Pronto')).toBeVisible();
  await expect(page.locator('#tela-gravacao [data-baixar]')).toBeVisible();
  expect(await rows(page, 'fichas')).toHaveLength(1);
  // Whether the recording also counts a meeting depends on which writing went first.
  expect(await speciesMet(page)).toEqual(
    expect.arrayContaining(['Boana boans', 'Boana faber', 'Scinax x-signatus']),
  );
});

for (const size of [
  { width: 320, height: 568 },
  { width: 1280, height: 800 },
]) {
  test(`the sheet fits ${size.width} x ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await emptyDevice(page);
    await openNew(page);
    await choose(page, [example()]);
    await expect(heading(page, 'O que há no arquivo')).toBeVisible();
    const overflow = await sheet(page).evaluate((one) => one.scrollWidth - one.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator('[data-confirmar]')).toBeInViewport();
  });
}
